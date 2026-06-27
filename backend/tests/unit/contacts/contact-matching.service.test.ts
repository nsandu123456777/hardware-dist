import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset } from 'vitest-mock-extended'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'

// Mock prisma before importing service
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

import { prisma } from '../../../src/config/index.js'
import { ContactMatchingService } from '../../../src/modules/contacts/contact-matching.service.js'

const mockPrisma = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>

describe('ContactMatchingService', () => {
  let service: ContactMatchingService

  beforeEach(() => {
    mockReset(mockPrisma)
    service = new ContactMatchingService()
  })

  describe('findMatch', () => {
    it('returns low confidence when no identifiers provided', async () => {
      const result = await service.findMatch({ tenantId: 'tenant-1' })

      expect(result.confidence).toBe('low')
      expect(result.contactId).toBeNull()
      expect(result.matchedBy).toBeNull()
    })

    it('returns low confidence when no contacts match', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        email: 'john@example.com',
      })

      expect(result.confidence).toBe('low')
      expect(result.contactId).toBeNull()
    })

    it('returns medium confidence for single email match', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        {
          id: 'contact-1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          emailNormalized: 'john@example.com',
          phone: null,
          phoneNormalized: null,
          mobile: null,
          mobileNormalized: null,
        } as any,
      ])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        email: 'john@example.com',
      })

      expect(result.confidence).toBe('medium')
      expect(result.matchedBy).toBe('email')
      expect(result.contactId).toBe('contact-1')
    })

    it('returns medium confidence for single phone match', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        {
          id: 'contact-2',
          firstName: 'Jane',
          lastName: 'Smith',
          email: null,
          emailNormalized: null,
          phone: '+14155551234',
          phoneNormalized: '+14155551234',
          mobile: null,
          mobileNormalized: null,
        } as any,
      ])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        phone: '(415) 555-1234',
      })

      expect(result.confidence).toBe('medium')
      expect(result.matchedBy).toBe('phone')
      expect(result.contactId).toBe('contact-2')
    })

    it('returns high confidence when both email and phone match same contact', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        {
          id: 'contact-1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          emailNormalized: 'john@example.com',
          phone: '+14155551234',
          phoneNormalized: '+14155551234',
          mobile: null,
          mobileNormalized: null,
        } as any,
      ])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        email: 'john@example.com',
        phone: '+14155551234',
      })

      expect(result.confidence).toBe('high')
      expect(result.matchedBy).toBe('both')
      expect(result.contactId).toBe('contact-1')
    })

    it('returns conflict when email matches one contact and phone matches another', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        {
          id: 'contact-1',
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          emailNormalized: 'john@example.com',
          phone: null,
          phoneNormalized: null,
          mobile: null,
          mobileNormalized: null,
        } as any,
        {
          id: 'contact-2',
          firstName: 'Jane',
          lastName: 'Smith',
          email: null,
          emailNormalized: null,
          phone: '+14155551234',
          phoneNormalized: '+14155551234',
          mobile: null,
          mobileNormalized: null,
        } as any,
      ])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        email: 'john@example.com',
        phone: '+14155551234',
      })

      expect(result.confidence).toBe('low')
      expect(result.contactId).toBeNull()
      expect(result.conflicts).toBeDefined()
      expect(result.conflicts).toHaveLength(2)
    })

    it('normalizes email before matching', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])

      await service.findMatch({
        tenantId: 'tenant-1',
        email: 'John+Newsletter@Gmail.com',
      })

      // Verify query used normalized email
      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([expect.objectContaining({ emailNormalized: 'john@gmail.com' })]),
          }),
        })
      )
    })

    it('normalizes phone before matching', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])

      await service.findMatch({
        tenantId: 'tenant-1',
        phone: '(415) 555-1234',
      })

      // Verify query used normalized phone
      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ phoneNormalized: '+14155551234' }),
              expect.objectContaining({ mobileNormalized: '+14155551234' }),
            ]),
          }),
        })
      )
    })

    it('matches phone against both phone and mobile fields', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        {
          id: 'contact-1',
          firstName: 'John',
          lastName: 'Doe',
          email: null,
          emailNormalized: null,
          phone: null,
          phoneNormalized: null,
          mobile: '+14155551234',
          mobileNormalized: '+14155551234',
        } as any,
      ])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        phone: '+14155551234',
      })

      expect(result.confidence).toBe('medium')
      expect(result.matchedBy).toBe('phone')
      expect(result.contactId).toBe('contact-1')
    })

    it('isolates by tenant', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])

      await service.findMatch({
        tenantId: 'tenant-1',
        email: 'john@example.com',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenantId: 'tenant-1',
            deletedAt: null,
          }),
        })
      )
    })

    it('handles conflict with detailed candidate information', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([
        {
          id: 'contact-1',
          emailNormalized: 'john@example.com',
          phoneNormalized: null,
          mobileNormalized: null,
        } as any,
        {
          id: 'contact-2',
          emailNormalized: null,
          phoneNormalized: '+14155551234',
          mobileNormalized: null,
        } as any,
      ])

      const result = await service.findMatch({
        tenantId: 'tenant-1',
        email: 'john@example.com',
        phone: '+14155551234',
      })

      expect(result.conflicts).toBeDefined()
      expect(result.conflicts).toEqual([
        {
          contactId: 'contact-1',
          reason: 'Matched by email',
          matchedBy: 'email',
        },
        {
          contactId: 'contact-2',
          reason: 'Matched by phone',
          matchedBy: 'phone',
        },
      ])
    })

    it('uses default country code US when not specified', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])

      await service.findMatch({
        tenantId: 'tenant-1',
        phone: '415-555-1234',
      })

      // Should normalize as US number
      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([expect.objectContaining({ phoneNormalized: '+14155551234' })]),
          }),
        })
      )
    })

    it('uses custom country code when specified', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])

      await service.findMatch({
        tenantId: 'tenant-1',
        phone: '020 7946 0958',
        defaultCountry: 'GB',
      })

      // Should normalize as UK number
      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([expect.objectContaining({ phoneNormalized: '+442079460958' })]),
          }),
        })
      )
    })
  })

  describe('getContactChannels', () => {
    it('returns distinct channels for contact', async () => {
      mockPrisma.conversation.findMany.mockResolvedValue([
        { channel: 'email' },
        { channel: 'whatsapp' },
        { channel: 'email' },
      ] as any)

      const channels = await service.getContactChannels('tenant-1', 'contact-1')

      expect(channels).toEqual(['email', 'whatsapp', 'email'])
      // Note: distinct is handled by Prisma
    })

    it('filters by tenant and contact', async () => {
      mockPrisma.conversation.findMany.mockResolvedValue([])

      await service.getContactChannels('tenant-1', 'contact-1')

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenantId: 'tenant-1',
            contactId: 'contact-1',
          },
        })
      )
    })

    it('selects only channel field', async () => {
      mockPrisma.conversation.findMany.mockResolvedValue([])

      await service.getContactChannels('tenant-1', 'contact-1')

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: {
            channel: true,
          },
        })
      )
    })

    it('uses distinct on channel field', async () => {
      mockPrisma.conversation.findMany.mockResolvedValue([])

      await service.getContactChannels('tenant-1', 'contact-1')

      expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          distinct: ['channel'],
        })
      )
    })

    it('returns empty array when no conversations', async () => {
      mockPrisma.conversation.findMany.mockResolvedValue([])

      const channels = await service.getContactChannels('tenant-1', 'contact-1')

      expect(channels).toEqual([])
    })
  })
})
