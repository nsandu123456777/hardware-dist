import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import { InboxTagService } from '../../../src/modules/inbox-tags/inbox-tag.service'

vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

import { prisma } from '../../../src/config/index.js'

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxTagService - Tenant Isolation', () => {
  let service: InboxTagService

  beforeEach(() => {
    mockReset(prismaMock)
    service = new InboxTagService()
  })

  it('should only return tags for the requesting tenant', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }
    const tenant2Request = { tenant: { id: 'tenant-2' }, user: { userId: 'user-2' } }

    prismaMock.inboxTag.findMany.mockResolvedValue([])

    await service.list(tenant1Request, { includeCount: true })
    expect(prismaMock.inboxTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-1' }),
      })
    )

    await service.list(tenant2Request, { includeCount: true })
    expect(prismaMock.inboxTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-2' }),
      })
    )
  })

  it('should prevent access to tags from other tenants', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    // Tag exists but belongs to different tenant
    prismaMock.inboxTag.findFirst.mockResolvedValue(null)

    await expect(service.delete(tenant1Request, 'tag-from-tenant-2')).rejects.toThrow('not found')
  })

  it('should enforce tenant boundary on create operations', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.inboxTag.findFirst.mockResolvedValue(null)
    prismaMock.inboxTag.aggregate.mockResolvedValue({
      _max: { order: 0 },
      _count: null,
      _avg: null,
      _sum: null,
      _min: null,
    } as any)
    prismaMock.inboxTag.create.mockResolvedValue({
      id: 'tag-1',
      name: 'Test',
      color: '#6b7280',
      order: 1,
      tenantId: 'tenant-1',
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      _count: { conversations: 0 },
    } as any)

    await service.create(tenant1Request, { name: 'Test' })

    // Verify create was called with correct tenantId
    expect(prismaMock.inboxTag.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should verify tenant ownership on update operations', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    // Tag doesn't exist for this tenant (belongs to another tenant)
    prismaMock.inboxTag.findFirst.mockResolvedValue(null)

    await expect(service.update(tenant1Request, 'tag-from-tenant-2', { name: 'Updated' })).rejects.toThrow('not found')

    // Verify findFirst included tenantId filter
    expect(prismaMock.inboxTag.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should verify tenant ownership when setting conversation tags', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.conversation.findFirst.mockResolvedValue({
      id: 'conv-1',
      tenantId: 'tenant-1',
    } as any)

    // Only return tags that belong to this tenant
    prismaMock.inboxTag.findMany.mockResolvedValue([
      {
        id: 'tag-1',
        name: 'Tag 1',
        color: '#6b7280',
        order: 0,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any,
    ])
    prismaMock.$transaction.mockImplementation(async (callback: any) => {
      return await callback(prismaMock)
    })
    prismaMock.conversationTag.deleteMany.mockResolvedValue({ count: 0 })
    prismaMock.conversationTag.createMany.mockResolvedValue({ count: 1 })
    prismaMock.conversationTag.findMany.mockResolvedValue([])

    await service.setConversationTags(tenant1Request, 'conv-1', ['tag-1'])

    // Verify tag query included tenantId filter
    expect(prismaMock.inboxTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should isolate tag reordering to tenant', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.inboxTag.findMany
      .mockResolvedValueOnce([{ id: 'tag-1' } as any, { id: 'tag-2' } as any])
      .mockResolvedValueOnce([])
    prismaMock.$transaction.mockResolvedValue([{} as any, {} as any])

    await service.reorder(tenant1Request, ['tag-2', 'tag-1'])

    // Verify findMany included tenantId filter
    expect(prismaMock.inboxTag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should prevent setting tags from another tenant on conversation', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.conversation.findFirst.mockResolvedValue({
      id: 'conv-1',
      tenantId: 'tenant-1',
    } as any)

    // Tag query returns only 1 tag (tag-2 belongs to another tenant)
    prismaMock.inboxTag.findMany.mockResolvedValue([
      {
        id: 'tag-1',
        name: 'Tag 1',
        color: '#6b7280',
        order: 0,
        tenantId: 'tenant-1',
        createdBy: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as any,
    ])

    // Attempt to set 2 tags but only 1 belongs to tenant
    await expect(service.setConversationTags(tenant1Request, 'conv-1', ['tag-1', 'tag-2'])).rejects.toThrow('not found')
  })
})
