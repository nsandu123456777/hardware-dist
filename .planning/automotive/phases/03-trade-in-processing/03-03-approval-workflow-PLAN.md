# PLAN: 03-03 Approval Workflow and Notifications

**Phase:** 3 - Trade-In Processing
**Plan:** 3 of 6
**Requirements:** AUTO-08.2, AUTO-08.3, AUTO-08.4

## Overview

Implement manager approval workflow for high-value trade-ins. Includes threshold-based routing, approval/rejection actions, and notification dispatch.

## Reusable Patterns (from REUSABLE_PATTERNS_RESEARCH.md)

- **Notification dispatcher**: Use existing `notification-dispatcher.service.ts` pattern
- **Notification events**: Add new event types following existing pattern
- **Tenant settings**: Store threshold in Tenant.settings JSON
- **Role-based routing**: Use TenantUser role checks for manager identification

**IMPORTANT: No existing approval workflow patterns** - This is NEW functionality.

## Success Criteria

1. TradeInApproval model tracks approval requests
2. Approval threshold configurable per tenant (in settings)
3. High-value trade-ins auto-routed to PENDING_APPROVAL status
4. Managers notified when approval needed
5. Approve/reject endpoints update status appropriately
6. Requester notified of approval/rejection outcome
7. Notification events added for trade-in workflow

## Tasks

### Task 1: Create TradeInApproval Model

**File:** `backend/prisma/schema.prisma`

**Action:** Add approval tracking model:

```prisma
enum ApprovalStatus {
  PENDING
  APPROVED
  REJECTED
}

model TradeInApproval {
  id            String         @id @default(uuid())
  tradeInId     String         @map("trade_in_id")
  tenantId      String         @map("tenant_id")
  requestedBy   String         @map("requested_by")
  requestedAt   DateTime       @default(now()) @map("requested_at")
  threshold     Decimal        @db.Decimal(12, 2) // Value that triggered approval
  offeredValue  Decimal        @db.Decimal(12, 2) @map("offered_value")
  reason        String?        // Why approval was needed
  status        ApprovalStatus @default(PENDING)
  approvedBy    String?        @map("approved_by")
  approvedAt    DateTime?      @map("approved_at")
  rejectedBy    String?        @map("rejected_by")
  rejectedAt    DateTime?      @map("rejected_at")
  notes         String?

  tradeIn       TradeIn        @relation(fields: [tradeInId], references: [id], onDelete: Cascade)
  tenant        Tenant         @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tradeInId])
  @@index([tenantId, status])
  @@map("trade_in_approvals")
}
```

**Also add relation to TradeIn model:**
```prisma
// In TradeIn model
approvals     TradeInApproval[]
```

**Verification:** Migration applies, model relationships work

### Task 2: Add Trade-In Notification Events

**File:** `backend/src/modules/notifications/notification-events.ts`

**Action:** Add trade-in event types:

```typescript
// Add to NotificationEventType union:
export type NotificationEventType =
  // ... existing types ...
  // Trade-Ins
  | 'trade_in_submitted'
  | 'trade_in_appraised'
  | 'trade_in_approval_requested'
  | 'trade_in_approved'
  | 'trade_in_rejected'
  | 'trade_in_converted'
  | 'system';

// Add to EVENT_TO_PREFERENCE_FIELD:
export const EVENT_TO_PREFERENCE_FIELD: Record<NotificationEventType, string> = {
  // ... existing mappings ...
  trade_in_submitted: 'tradeInUpdates',
  trade_in_appraised: 'tradeInUpdates',
  trade_in_approval_requested: 'tradeInApprovals',
  trade_in_approved: 'tradeInUpdates',
  trade_in_rejected: 'tradeInUpdates',
  trade_in_converted: 'tradeInUpdates',
};
```

**Verification:** New event types registered

### Task 3: Create Approval Service

**File:** `backend/src/modules/automotive/trade-in/trade-in-approval.service.ts`

**Action:** Create approval workflow service:

```typescript
import type { FastifyRequest } from 'fastify';
import { prisma } from '../../../config/index.js';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../../utils/errors.js';
import { notificationDispatcher } from '../../notifications/notification-dispatcher.service.js';

const DEFAULT_APPROVAL_THRESHOLD = 50000; // R50,000 default

export class TradeInApprovalService {
  /**
   * Get approval threshold from tenant settings
   */
  async getApprovalThreshold(tenantId: string): Promise<number> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });

    const settings = tenant?.settings as any;
    return settings?.automotive?.tradeInApprovalThreshold ?? DEFAULT_APPROVAL_THRESHOLD;
  }

  /**
   * Check if trade-in value requires approval
   */
  async requiresApproval(tenantId: string, offeredValue: number): Promise<boolean> {
    const threshold = await this.getApprovalThreshold(tenantId);
    return offeredValue >= threshold;
  }

  /**
   * Get managers for approval notifications
   */
  async getApprovalManagers(tenantId: string, branchId: string): Promise<string[]> {
    // Get branch managers or corporate users
    const managers = await prisma.tenantUser.findMany({
      where: {
        tenantId,
        isActive: true,
        OR: [
          // Branch managers for this branch
          {
            branchStaff: {
              some: {
                branchId,
                role: 'MANAGER',
              },
            },
          },
          // Corporate scope users (can approve for any branch)
          {
            role: { name: { in: ['Admin', 'Sales Manager'] } },
          },
        ],
      },
      select: { userId: true },
    });

    return managers.map(m => m.userId);
  }

  /**
   * Request approval for a trade-in
   */
  async requestApproval(request: FastifyRequest, tradeInId: string): Promise<any> {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
      include: { branch: true },
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    if (tradeIn.status !== 'APPRAISED') {
      throw new BadRequestError('Trade-in must be appraised before requesting approval');
    }

    if (!tradeIn.offeredValue) {
      throw new BadRequestError('Trade-in must have an offered value');
    }

    const offeredValue = Number(tradeIn.offeredValue);
    const threshold = await this.getApprovalThreshold(tenantId);

    // Check if approval is actually needed
    if (offeredValue < threshold) {
      // Auto-approve
      const updated = await prisma.tradeIn.update({
        where: { id: tradeInId },
        data: { status: 'APPROVED' },
      });
      return { autoApproved: true, tradeIn: updated };
    }

    // Create approval request
    const approval = await prisma.tradeInApproval.create({
      data: {
        tradeInId,
        tenantId,
        requestedBy: userId,
        threshold,
        offeredValue,
        reason: `Offered value (${offeredValue}) exceeds threshold (${threshold})`,
      },
    });

    // Update trade-in status
    await prisma.tradeIn.update({
      where: { id: tradeInId },
      data: { status: 'PENDING_APPROVAL' },
    });

    // Notify managers
    const managers = await this.getApprovalManagers(tenantId, tradeIn.branchId);

    for (const managerId of managers) {
      await notificationDispatcher.dispatch({
        type: 'trade_in_approval_requested',
        tenantId,
        userId: managerId,
        title: 'Trade-In Approval Required',
        message: `High-value trade-in (R${offeredValue.toLocaleString()}) needs your approval`,
        link: `/automotive/trade-ins/${tradeInId}`,
        metadata: {
          tradeInId,
          offeredValue,
          threshold,
          make: tradeIn.make,
          model: tradeIn.model,
          year: tradeIn.year,
        },
      }).catch(err => console.error('Failed to notify manager:', err));
    }

    return { autoApproved: false, approval };
  }

  /**
   * Approve a trade-in
   */
  async approve(
    request: FastifyRequest,
    tradeInId: string,
    notes?: string
  ): Promise<any> {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId;

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    // Check manager permission
    const isManager = await this.isApprovalManager(tenantId, userId, tradeIn.branchId);
    if (!isManager) {
      throw new ForbiddenError('Only managers can approve trade-ins');
    }

    // Find pending approval
    const approval = await prisma.tradeInApproval.findFirst({
      where: { tradeInId, status: 'PENDING' },
    });

    return await prisma.$transaction(async (tx) => {
      // Update approval record if exists
      if (approval) {
        await tx.tradeInApproval.update({
          where: { id: approval.id },
          data: {
            status: 'APPROVED',
            approvedBy: userId,
            approvedAt: new Date(),
            notes,
          },
        });
      }

      // Update trade-in status
      const updated = await tx.tradeIn.update({
        where: { id: tradeInId },
        data: {
          status: 'APPROVED',
          internalNotes: tradeIn.internalNotes
            ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Approved by manager. ${notes || ''}`
            : `[${new Date().toISOString()}] Approved by manager. ${notes || ''}`,
        },
      });

      // Notify the requester
      if (approval) {
        await notificationDispatcher.dispatch({
          type: 'trade_in_approved',
          tenantId,
          userId: approval.requestedBy,
          title: 'Trade-In Approved',
          message: `Your trade-in for ${tradeIn.make} ${tradeIn.model} has been approved`,
          link: `/automotive/trade-ins/${tradeInId}`,
          metadata: { tradeInId },
        }).catch(err => console.error('Failed to notify requester:', err));
      }

      return updated;
    });
  }

  /**
   * Reject a trade-in
   */
  async reject(
    request: FastifyRequest,
    tradeInId: string,
    reason: string
  ): Promise<any> {
    const tenantId = (request as any).tenant!.id;
    const userId = (request as any).userId;

    if (!reason || reason.trim().length === 0) {
      throw new BadRequestError('Rejection reason is required');
    }

    const tradeIn = await prisma.tradeIn.findFirst({
      where: { id: tradeInId, tenantId, deletedAt: null },
    });

    if (!tradeIn) {
      throw new NotFoundError('TradeIn', tradeInId);
    }

    // Check manager permission
    const isManager = await this.isApprovalManager(tenantId, userId, tradeIn.branchId);
    if (!isManager) {
      throw new ForbiddenError('Only managers can reject trade-ins');
    }

    // Find pending approval
    const approval = await prisma.tradeInApproval.findFirst({
      where: { tradeInId, status: 'PENDING' },
    });

    return await prisma.$transaction(async (tx) => {
      // Update approval record if exists
      if (approval) {
        await tx.tradeInApproval.update({
          where: { id: approval.id },
          data: {
            status: 'REJECTED',
            rejectedBy: userId,
            rejectedAt: new Date(),
            notes: reason,
          },
        });
      }

      // Update trade-in status
      const updated = await tx.tradeIn.update({
        where: { id: tradeInId },
        data: {
          status: 'REJECTED',
          internalNotes: tradeIn.internalNotes
            ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Rejected: ${reason}`
            : `[${new Date().toISOString()}] Rejected: ${reason}`,
        },
      });

      // Notify the requester
      if (approval) {
        await notificationDispatcher.dispatch({
          type: 'trade_in_rejected',
          tenantId,
          userId: approval.requestedBy,
          title: 'Trade-In Rejected',
          message: `Your trade-in for ${tradeIn.make} ${tradeIn.model} was not approved. Reason: ${reason}`,
          link: `/automotive/trade-ins/${tradeInId}`,
          metadata: { tradeInId, reason },
        }).catch(err => console.error('Failed to notify requester:', err));
      }

      return updated;
    });
  }

  /**
   * Check if user is an approval manager
   */
  private async isApprovalManager(
    tenantId: string,
    userId: string,
    branchId: string
  ): Promise<boolean> {
    const user = await prisma.tenantUser.findFirst({
      where: {
        tenantId,
        userId,
        isActive: true,
        OR: [
          // Branch manager
          {
            branchStaff: {
              some: {
                branchId,
                role: 'MANAGER',
              },
            },
          },
          // Admin role
          {
            role: { name: 'Admin' },
          },
        ],
      },
    });

    return !!user;
  }
}
```

**Verification:** Approval flow works end-to-end

### Task 4: Add Approval Schema

**File:** `backend/src/modules/automotive/trade-in/trade-in.schema.ts`

**Action:** Add approval-related schemas:

```typescript
export const requestApprovalSchema = z.object({
  // Optional - request can be implicit from status transition
});

export const approveTradeInSchema = z.object({
  notes: z.string().max(500).optional(),
});

export const rejectTradeInSchema = z.object({
  reason: z.string().min(1, 'Rejection reason is required').max(500),
});
```

**Verification:** Validation schemas exist

### Task 5: Add Approval Controller Methods

**File:** `backend/src/modules/automotive/trade-in/trade-in.controller.ts`

**Action:** Add approval handlers:

```typescript
import { TradeInApprovalService } from './trade-in-approval.service.js';

const approvalService = new TradeInApprovalService();

// In TradeInController class:

async requestApproval(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const result = await approvalService.requestApproval(request, id);

  if (result.autoApproved) {
    return reply.send(success({
      message: 'Trade-in auto-approved (below threshold)',
      tradeIn: result.tradeIn,
    }));
  }

  return reply.send(success({
    message: 'Approval requested',
    approval: result.approval,
  }));
}

async approve(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const result = approveTradeInSchema.safeParse(request.body);
  if (!result.success) {
    throw new BadRequestError(result.error.errors[0].message);
  }

  const tradeIn = await approvalService.approve(request, id, result.data.notes);
  return reply.send(success({ tradeIn }));
}

async reject(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const result = rejectTradeInSchema.safeParse(request.body);
  if (!result.success) {
    throw new BadRequestError(result.error.errors[0].message);
  }

  const tradeIn = await approvalService.reject(request, id, result.data.reason);
  return reply.send(success({ tradeIn }));
}
```

**Verification:** Controller methods handle approval actions

### Task 6: Add Approval Routes

**File:** `backend/src/modules/automotive/trade-in/trade-in.routes.ts`

**Action:** Add approval routes:

```typescript
// Approval workflow routes
app.post('/:id/request-approval', { handler: controller.requestApproval.bind(controller) });
app.post('/:id/approve', { handler: controller.approve.bind(controller) });
app.post('/:id/reject', { handler: controller.reject.bind(controller) });
```

**Verification:** Approval endpoints accessible

### Task 7: Run Migration

**Command:**
```bash
npx prisma migrate dev --name add_trade_in_approval
npx prisma generate
```

**Verification:** Migration applies, types available

## Dependencies

- Plan 03-01 (TradeIn entity)
- Plan 03-02 (TradeIn API)
- Notification dispatcher service (existing)

## Estimated Tasks: 7
