import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset, DeepMockProxy } from 'vitest-mock-extended'
import { PrismaClient } from '../../../src/generated/prisma/client.js'
import { InboxFolderService } from '../../../src/modules/inbox-folders/inbox-folder.service'

vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

import { prisma } from '../../../src/config/index.js'

const prismaMock = prisma as unknown as DeepMockProxy<PrismaClient>

describe('InboxFolderService - Tenant Isolation', () => {
  let service: InboxFolderService

  beforeEach(() => {
    mockReset(prismaMock)
    service = new InboxFolderService()
  })

  it('should only return folders for the requesting tenant', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }
    const tenant2Request = { tenant: { id: 'tenant-2' }, user: { userId: 'user-2' } }

    prismaMock.inboxFolder.findMany.mockResolvedValue([])

    await service.list(tenant1Request, { includeCount: true })
    expect(prismaMock.inboxFolder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-1' }),
      })
    )

    await service.list(tenant2Request, { includeCount: true })
    expect(prismaMock.inboxFolder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantId: 'tenant-2' }),
      })
    )
  })

  it('should prevent access to folders from other tenants', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    // Folder exists but belongs to different tenant
    prismaMock.inboxFolder.findFirst.mockResolvedValue(null)

    await expect(service.delete(tenant1Request, 'folder-from-tenant-2')).rejects.toThrow('not found')
  })

  it('should enforce tenant boundary on create operations', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.inboxFolder.findFirst.mockResolvedValue(null)
    prismaMock.inboxFolder.aggregate.mockResolvedValue({
      _max: { order: 0 },
      _count: null,
      _avg: null,
      _sum: null,
      _min: null,
    } as any)
    prismaMock.inboxFolder.create.mockResolvedValue({
      id: 'folder-1',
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
    expect(prismaMock.inboxFolder.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should verify tenant ownership on update operations', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    // Folder doesn't exist for this tenant (belongs to another tenant)
    prismaMock.inboxFolder.findFirst.mockResolvedValue(null)

    await expect(service.update(tenant1Request, 'folder-from-tenant-2', { name: 'Updated' })).rejects.toThrow(
      'not found'
    )

    // Verify findFirst included tenantId filter
    expect(prismaMock.inboxFolder.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should verify tenant ownership when adding conversations to folder', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.inboxFolder.findFirst.mockResolvedValue({
      id: 'folder-1',
      name: 'Test',
      color: '#6b7280',
      order: 0,
      tenantId: 'tenant-1',
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as any)

    // Only return conversations that belong to this tenant
    prismaMock.conversation.findMany.mockResolvedValue([
      { id: 'conv-1' } as any, // belongs to tenant-1
    ])
    prismaMock.conversationFolder.findMany.mockResolvedValue([])
    prismaMock.conversationFolder.createMany.mockResolvedValue({ count: 1 })

    await service.addConversations(tenant1Request, 'folder-1', ['conv-1', 'conv-2'])

    // Verify conversation query included tenantId filter
    expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })

  it('should isolate folder reordering to tenant', async () => {
    const tenant1Request = { tenant: { id: 'tenant-1' }, user: { userId: 'user-1' } }

    prismaMock.inboxFolder.findMany
      .mockResolvedValueOnce([{ id: 'folder-1' } as any, { id: 'folder-2' } as any])
      .mockResolvedValueOnce([])
    prismaMock.$transaction.mockResolvedValue([{} as any, {} as any])

    await service.reorder(tenant1Request, ['folder-2', 'folder-1'])

    // Verify findMany included tenantId filter
    expect(prismaMock.inboxFolder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenantId: 'tenant-1',
        }),
      })
    )
  })
})
