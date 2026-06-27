# Phase 3: Trade-In Processing - Reusable Patterns Research

**Researched:** 2026-01-22
**Confidence:** HIGH
**Purpose:** Identify concrete reusable patterns from the Zorah CRM codebase for implementing Phase 3: Trade-In Processing

---

## Executive Summary

The Zorah CRM codebase provides **extensive reusable patterns** for all Phase 3 requirements. Key findings:

1. **Pipeline/Workflow**: Deal pipeline + stage system is FULLY reusable for trade-in status workflow
2. **Approval Patterns**: No existing approval workflows found - needs new implementation
3. **Entity Conversion**: No direct conversion patterns - needs new implementation
4. **Notifications**: Robust notification dispatcher system ready for trade-in events
5. **Frontend Workflow**: Kanban board, status badges, and React Query hooks all reusable
6. **Contact Linking**: DealContact pattern with roles is PERFECT template for trade-ins
7. **API Hooks**: useBranches/useVehicles pattern directly applicable to useTradeIns
8. **Form Patterns**: VehicleForm with Zod validation is excellent template for appraisal forms

**Primary Recommendation:** Reuse the Deal/Pipeline pattern for trade-in workflow, adapt DealContact pattern for trade-in contacts, and create NEW approval and conversion logic.

---

## 1. Pipeline/Workflow Patterns

### Pattern: Deal Pipeline + PipelineStage

**Location:** `/Users/joecronje/zorah_crm/backend/src/modules/deals/` and `/Users/joecronje/zorah_crm/backend/src/modules/pipelines/`

**What it provides:**
- Pipeline entity with ordered stages
- Stage history tracking (who moved, when, duration)
- Stage probability and win/loss flags
- Kanban view aggregation

**Code Example - Deal Stage Movement:**

```typescript
// From deal.service.ts:736-790
async moveStage(request: FastifyRequest, id: string, newStageId: string): Promise<DealResponse> {
  const deal = await prisma.deal.findFirst({
    where: { id, tenantId, deletedAt: null },
    include: { pipeline: { include: { stages: true } } },
  });

  // Verify stage belongs to same pipeline
  const stage = deal.pipeline.stages.find(s => s.id === newStageId);
  if (!stage) {
    throw new BadRequestError(`Stage ${newStageId} does not belong to pipeline ${deal.pipelineId}`);
  }

  // Calculate duration in previous stage
  const duration = Math.floor((Date.now() - deal.stageEnteredAt.getTime()) / 1000);

  // Record stage movement and update deal
  const [, updated] = await prisma.$transaction([
    prisma.dealStageHistory.create({
      data: {
        dealId: id,
        fromStageId: deal.stageId,
        toStageId: newStageId,
        movedBy: userId,
        duration,
      },
    }),
    prisma.deal.update({
      where: { id },
      data: {
        stageId: newStageId,
        stageEnteredAt: new Date(),
        isWon: stage.isWon ? true : deal.isWon,
        isLost: stage.isLost ? true : deal.isLost,
        actualCloseDate: (stage.isWon || stage.isLost) && !deal.actualCloseDate ? new Date() : deal.actualCloseDate,
      },
      include: dealInclude,
    }),
  ]);

  return toDealResponse(updated);
}
```

**Code Example - Stage History:**

```typescript
// DealStageHistory model from schema.prisma:522-534
model DealStageHistory {
  id          String   @id @default(uuid())
  dealId      String   @map("deal_id")
  fromStageId String?  @map("from_stage_id")
  toStageId   String   @map("to_stage_id")
  movedBy     String   @map("moved_by")
  movedAt     DateTime @default(now()) @map("moved_at")
  duration    Int?
  deal        Deal     @relation(fields: [dealId], references: [id], onDelete: Cascade)

  @@index([dealId])
  @@map("deal_stage_history")
}
```

**Code Example - Kanban View:**

```typescript
// From deal.service.ts:940-1000
async getKanban(request: FastifyRequest, pipelineId: string): Promise<KanbanResponse> {
  const pipeline = await prisma.pipeline.findFirst({
    where: { id: pipelineId, tenantId, deletedAt: null },
    include: { stages: { orderBy: { order: 'asc' } } },
  });

  const deals = await prisma.deal.findMany({
    where: { pipelineId, tenantId, deletedAt: null },
    include: dealInclude,
    orderBy: [{ value: 'desc' }, { createdAt: 'asc' }],
  });

  // Group deals by stage
  const dealsByStage = new Map<string, typeof deals>();
  for (const deal of deals) {
    const stageDeals = dealsByStage.get(deal.stageId) || [];
    stageDeals.push(deal);
    dealsByStage.set(deal.stageId, stageDeals);
  }

  // Build stage responses
  const stages: KanbanStageResponse[] = pipeline.stages.map(stage => {
    const stageDeals = dealsByStage.get(stage.id) || [];
    const totalValue = stageDeals.reduce((sum, d) => sum + Number(d.value), 0);
    return {
      id: stage.id,
      name: stage.name,
      order: stage.order,
      color: stage.color,
      probability: stage.probability,
      isWon: stage.isWon,
      isLost: stage.isLost,
      deals: stageDeals.map(toDealResponse),
      totalValue,
      dealsCount: stageDeals.length,
    };
  });

  return {
    pipeline: { id: pipeline.id, name: pipeline.name },
    stages,
    summary: { totalDeals, totalValue, weightedValue },
  };
}
```

**Application to Trade-Ins:**

Trade-in workflow maps to pipeline stages:

| Trade-In Status | Pipeline Equivalent | Notes |
|-----------------|---------------------|-------|
| PENDING | Initial stage | Trade-in submitted |
| APPRAISED | Middle stage | Valuation completed |
| APPROVED | Pre-final stage | Manager approved (if needed) |
| COMPLETED | Final stage (isWon=true) | Accepted, vehicle created |
| REJECTED | Final stage (isLost=true) | Declined |

**Implementation Approach:**

1. Create `TradeInStageHistory` model (copy DealStageHistory)
2. Add `stageId`, `stageEnteredAt` to `TradeIn` model
3. Create `moveTradeInStage()` method (copy moveStage pattern)
4. Track duration in each appraisal stage
5. Set `isWon=true` when approved, `isLost=true` when rejected

**Confidence:** HIGH - Pattern is battle-tested and maps perfectly to trade-in workflow

---

## 2. Approval Patterns

### Finding: NO EXISTING APPROVAL WORKFLOWS

**Search Results:**
- Searched for: `approv`, `authoriz`, `threshold`, `manager sign`
- Found in: `invoice.service.ts`, `quote.service.ts`, `suppression.service.ts`
- Result: Only status approvals (quote acceptance), NO manager approval workflows

**What EXISTS:**
- Status transitions (quote: draft → sent → accepted)
- User role checks (via TenantUser → Role)
- Notification on status changes

**What DOES NOT EXIST:**
- Multi-step approval workflows
- Manager sign-off patterns
- Threshold-based routing
- Approval history tracking

**Gap Analysis:**

Trade-ins need:
```
IF trade-in value > threshold (e.g., R50,000)
  THEN require manager approval
  ELSE auto-approve
```

**Recommended Implementation:**

Create NEW approval system with these components:

1. **TradeInApproval model:**
```prisma
model TradeInApproval {
  id           String   @id @default(uuid())
  tradeInId    String   @map("trade_in_id")
  requestedBy  String   @map("requested_by")
  requestedAt  DateTime @default(now()) @map("requested_at")
  approvedBy   String?  @map("approved_by")
  approvedAt   DateTime? @map("approved_at")
  rejectedBy   String?  @map("rejected_by")
  rejectedAt   DateTime? @map("rejected_at")
  status       ApprovalStatus @default(PENDING)
  notes        String?
  threshold    Decimal  @db.Decimal(12, 2) // What triggered approval

  tradeIn      TradeIn  @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@index([tradeInId])
  @@map("trade_in_approvals")
}

enum ApprovalStatus {
  PENDING
  APPROVED
  REJECTED
}
```

2. **Service method pattern:**
```typescript
async requestApproval(tradeInId: string, userId: string): Promise<Approval> {
  const tradeIn = await prisma.tradeIn.findFirst({ where: { id: tradeInId } });

  // Check if approval needed
  const threshold = await this.getApprovalThreshold(tenantId);
  if (tradeIn.offeredValue <= threshold) {
    // Auto-approve
    return this.autoApprove(tradeInId, userId);
  }

  // Create approval request
  const approval = await prisma.tradeInApproval.create({
    data: {
      tradeInId,
      requestedBy: userId,
      threshold,
    },
  });

  // Notify managers
  await this.notifyManagers(tradeIn, approval);

  return approval;
}

async approve(approvalId: string, managerId: string, notes?: string): Promise<Approval> {
  const approval = await prisma.tradeInApproval.update({
    where: { id: approvalId },
    data: {
      approvedBy: managerId,
      approvedAt: new Date(),
      status: 'APPROVED',
      notes,
    },
  });

  // Move trade-in to APPROVED stage
  await this.moveTradeInStage(approval.tradeInId, 'APPROVED', managerId);

  // Notify requester
  await notificationDispatcher.dispatch({
    type: 'trade_in_approved',
    userId: approval.requestedBy,
    ...
  });

  return approval;
}
```

3. **Threshold configuration:**
Store in tenant settings:
```typescript
// In Tenant.settings JSON field
{
  "automotive": {
    "tradeInApprovalThreshold": 50000,
    "tradeInApprovalManagers": ["userId1", "userId2"]
  }
}
```

**Confidence:** MEDIUM - No existing pattern, but clear path forward using role checks + notifications

---

## 3. Entity Conversion Patterns

### Finding: NO DIRECT CONVERSION PATTERNS

**Search Results:**
- Searched for: `convertTo`, `transform`, `clone`, `copy`, `duplicate`
- Found: Schema transformations (API responses), no entity-to-entity conversion

**What EXISTS:**
- `toDealResponse()` - Prisma → API response
- `toVehicleResponse()` - Prisma → API response
- Quote → Invoice linkage (via `invoiceId` FK, not data copying)

**What DOES NOT EXIST:**
- Entity cloning patterns
- Data transformation workflows
- Source tracking for converted entities

**Gap Analysis:**

Trade-in → Vehicle conversion needs:
1. Copy data from TradeIn to new Vehicle
2. Mark TradeIn as converted (status)
3. Link Vehicle back to TradeIn (sourceId)
4. Preserve audit trail

**Recommended Implementation:**

Create conversion service method:

```typescript
// trade-in.service.ts
async convertToVehicle(
  request: FastifyRequest,
  tradeInId: string
): Promise<{ tradeIn: TradeIn; vehicle: Vehicle }> {
  const tenantId = request.tenant!.id;
  const userId = request.user!.userId;

  const tradeIn = await prisma.tradeIn.findFirst({
    where: { id: tradeInId, tenantId, deletedAt: null },
  });

  if (!tradeIn) {
    throw new NotFoundError('TradeIn', tradeInId);
  }

  if (tradeIn.status !== 'APPROVED') {
    throw new BadRequestError('Trade-in must be approved before conversion');
  }

  if (tradeIn.convertedVehicleId) {
    throw new ConflictError('Trade-in already converted to vehicle');
  }

  // Use transaction for atomicity
  const result = await prisma.$transaction(async (tx) => {
    // Create vehicle from trade-in data
    const vehicle = await tx.vehicle.create({
      data: {
        tenantId,
        branchId: tradeIn.branchId,
        vin: tradeIn.vin,
        stockNumber: await generateStockNumber(tenantId), // Auto-generate
        make: tradeIn.make,
        model: tradeIn.model,
        variant: tradeIn.variant,
        year: tradeIn.year,
        bodyType: tradeIn.bodyType,
        engineSize: tradeIn.engineSize,
        fuelType: tradeIn.fuelType,
        transmission: tradeIn.transmission,
        drivetrain: tradeIn.drivetrain,
        mileage: tradeIn.mileage,
        mileageUnit: tradeIn.mileageUnit,
        exteriorColor: tradeIn.exteriorColor,
        interiorColor: tradeIn.interiorColor,
        // Use accepted value as cost price
        costPrice: tradeIn.acceptedValue,
        currency: tradeIn.currency,
        status: 'IN_STOCK',
        condition: 'Used', // Trade-ins are always used
        features: tradeIn.features || [],
        description: tradeIn.notes, // Trade-in notes become description
        purchaseDate: new Date(),
        source: 'Trade-In',
        sourceId: tradeInId, // Link back to trade-in
        createdBy: userId,
      },
    });

    // Update trade-in with conversion info
    const updatedTradeIn = await tx.tradeIn.update({
      where: { id: tradeInId },
      data: {
        convertedVehicleId: vehicle.id,
        convertedAt: new Date(),
        convertedBy: userId,
        status: 'CONVERTED', // New final status
      },
    });

    // Copy media items
    const mediaItems = await tx.tradeInMediaItem.findMany({
      where: { tradeInId, deletedAt: null },
    });

    if (mediaItems.length > 0) {
      await tx.vehicleMediaItem.createMany({
        data: mediaItems.map((item) => ({
          vehicleId: vehicle.id,
          tenantId,
          type: item.type,
          filename: item.filename,
          url: item.url,
          thumbnailUrl: item.thumbnailUrl,
          mimeType: item.mimeType,
          size: item.size,
          sortOrder: item.sortOrder,
          isPrimary: item.isPrimary,
          caption: item.caption,
          altText: item.altText,
          uploadedBy: userId,
        })),
      });
    }

    return { tradeIn: updatedTradeIn, vehicle };
  });

  // Notify user
  await notificationDispatcher.dispatch({
    type: 'trade_in_converted',
    tenantId,
    userId: tradeIn.contactId, // Notify customer
    title: 'Trade-In Converted',
    message: `Your trade-in has been added to inventory as ${result.vehicle.stockNumber}`,
    link: `/automotive/vehicles/${result.vehicle.id}`,
  });

  return result;
}
```

**Database Schema Additions:**

```prisma
model TradeIn {
  // ... existing fields ...

  // Conversion tracking
  convertedVehicleId String?   @map("converted_vehicle_id")
  convertedAt        DateTime? @map("converted_at")
  convertedBy        String?   @map("converted_by")
  convertedVehicle   Vehicle?  @relation("TradeInConversion", fields: [convertedVehicleId], references: [id])

  @@index([convertedVehicleId])
}

model Vehicle {
  // ... existing fields ...

  // Source tracking
  source         String? // "Trade-In", "Auction", "Purchase"
  sourceId       String? @map("source_id") // TradeIn ID if source=Trade-In
  sourceTradeIn  TradeIn? @relation("TradeInConversion")
}
```

**Confidence:** HIGH - Clear implementation path, leverages existing Vehicle creation patterns

---

## 4. Notification Patterns

### Pattern: NotificationDispatcher + Event Types

**Location:** `/Users/joecronje/zorah_crm/backend/src/modules/notifications/`

**What it provides:**
- Centralized notification dispatcher
- User preference checking (in-app, email)
- WebSocket real-time delivery
- Email queue integration
- Notification history

**Code Example - Notification Dispatcher:**

```typescript
// From notification-dispatcher.service.ts:20-92
async dispatch(event: NotificationEvent): Promise<{ id: string } | null> {
  const { type, tenantId, userId, title, message, link, metadata } = event;

  // Get preference field name for this event type
  const preferenceField = EVENT_TO_PREFERENCE_FIELD[type];

  // Check in-app preference (system notifications always sent)
  if (type !== 'system') {
    const shouldSendInApp = await shouldNotify(userId, preferenceField, 'inApp');
    if (!shouldSendInApp) {
      logger.debug({ userId, type, preferenceField }, 'User opted out of in-app notification');
      return null;
    }
  }

  // Create the notification
  const notification = await prisma.notification.create({
    data: {
      tenantId,
      userId,
      type: this.mapToNotificationType(type),
      title,
      message,
      link,
      metadata: metadata as Prisma.InputJsonValue ?? undefined,
    },
  });

  // Emit via WebSocket for real-time delivery
  emitToUser(userId, 'notification', {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    link: notification.link,
    metadata: notification.metadata,
    createdAt: notification.createdAt,
    isRead: false,
  });

  // Queue email notification
  const shouldSendEmail = await shouldNotify(userId, preferenceField, 'email');
  if (shouldSendEmail) {
    await queueNotificationEmail({
      notificationId: notification.id,
      userId,
      tenantId,
      type,
    });
  }

  return { id: notification.id };
}
```

**Code Example - Event Types:**

```typescript
// From notification-events.ts:6-42
export type NotificationEventType =
  // Deals
  | 'deal_won'
  | 'deal_lost'
  | 'deal_stage_changed'
  // Tasks
  | 'task_assigned'
  | 'task_due'
  // Quotes
  | 'quote_viewed'
  | 'quote_accepted'
  | 'quote_rejected'
  // ... etc
  | 'system';

export interface NotificationEvent {
  type: NotificationEventType;
  tenantId: string;
  userId: string; // Recipient
  title: string;
  message?: string;
  link?: string;
  metadata?: Record<string, unknown>;
}
```

**Code Example - Usage in Deal Service:**

```typescript
// From deal.service.ts:794-806
if (stage.isWon && !deal.isWon && updated.ownerId) {
  notificationDispatcher.dispatch({
    type: 'deal_won',
    tenantId,
    userId: updated.ownerId,
    title: 'Deal Won! 🎉',
    message: `Congratulations! "${updated.name}" has been won`,
    link: `/deals/${updated.id}`,
    metadata: { dealId: updated.id, value: updated.value?.toNumber() },
  }).catch(err => {
    logger.error({ dealId: id, error: err }, 'Failed to dispatch deal won notification');
  });
}
```

**Application to Trade-Ins:**

Add new notification event types to `notification-events.ts`:

```typescript
export type NotificationEventType =
  // ... existing types ...
  // Trade-Ins
  | 'trade_in_submitted'
  | 'trade_in_appraised'
  | 'trade_in_approved'
  | 'trade_in_rejected'
  | 'trade_in_approval_requested'
  | 'trade_in_converted'
  | 'system';

export const EVENT_TO_PREFERENCE_FIELD: Record<NotificationEventType, string> = {
  // ... existing mappings ...
  trade_in_submitted: 'tradeInSubmitted',
  trade_in_appraised: 'tradeInAppraised',
  trade_in_approved: 'tradeInApproved',
  trade_in_rejected: 'tradeInRejected',
  trade_in_approval_requested: 'tradeInApprovalRequested',
  trade_in_converted: 'tradeInConverted',
  // ...
};
```

**Usage in TradeIn Service:**

```typescript
// When appraisal completed
await notificationDispatcher.dispatch({
  type: 'trade_in_appraised',
  tenantId,
  userId: tradeIn.contactId, // Notify customer
  title: 'Trade-In Appraisal Complete',
  message: `We've appraised your ${tradeIn.make} ${tradeIn.model} at ${formatCurrency(tradeIn.offeredValue)}`,
  link: `/automotive/trade-ins/${tradeIn.id}`,
  metadata: {
    tradeInId: tradeIn.id,
    make: tradeIn.make,
    model: tradeIn.model,
    offeredValue: tradeIn.offeredValue,
  },
});

// When approval needed
await notificationDispatcher.dispatch({
  type: 'trade_in_approval_requested',
  tenantId,
  userId: managerId, // Notify manager
  title: 'Trade-In Approval Required',
  message: `High-value trade-in (${formatCurrency(tradeIn.offeredValue)}) needs your approval`,
  link: `/automotive/trade-ins/${tradeIn.id}`,
  metadata: {
    tradeInId: tradeIn.id,
    offeredValue: tradeIn.offeredValue,
    threshold: approvalThreshold,
  },
});
```

**Confidence:** HIGH - Notification system is fully ready, just need to add new event types

---

## 5. Frontend Workflow/Status Patterns

### Pattern: VehicleStatusBadge + Kanban Board

**Location:** `/Users/joecronje/zorah_crm/frontend/src/components/vehicles/VehicleStatusBadge.tsx`

**What it provides:**
- Status badge component with dropdown for status changes
- Color-coded status variants
- Optimistic updates with React Query
- Toast notifications

**Code Example - Status Badge:**

```typescript
// From VehicleStatusBadge.tsx:8-63
const STATUS_CONFIG: Record<VehicleStatus, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  IN_STOCK: { label: 'In Stock', variant: 'default' },
  RESERVED: { label: 'Reserved', variant: 'secondary' },
  SOLD: { label: 'Sold', variant: 'outline' },
  IN_TRANSIT: { label: 'In Transit', variant: 'secondary' },
  IN_WORKSHOP: { label: 'In Workshop', variant: 'destructive' },
};

export function VehicleStatusBadge({ vehicleId, status, editable = false }: VehicleStatusBadgeProps) {
  const updateStatus = useUpdateVehicleStatus();
  const config = STATUS_CONFIG[status];

  const handleStatusChange = async (newStatus: VehicleStatus) => {
    if (newStatus === status) return;

    try {
      await updateStatus.mutateAsync({ id: vehicleId, status: newStatus });
      toast.success(`Status updated to ${STATUS_CONFIG[newStatus].label}`);
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  if (!editable) {
    return <Badge variant={config.variant}>{config.label}</Badge>;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Badge variant={config.variant} className="cursor-pointer hover:opacity-80">
          {config.label}
          <ChevronDown className="h-3 w-3 ml-1" />
        </Badge>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {Object.entries(STATUS_CONFIG).map(([key, value]) => (
          <DropdownMenuItem
            key={key}
            onClick={() => handleStatusChange(key as VehicleStatus)}
            className="flex items-center gap-2"
          >
            {status === key && <Check className="h-4 w-4" />}
            <span className={status === key ? 'font-medium' : ''}>{value.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

**Code Example - Kanban Hook:**

```typescript
// From useDeals.ts:102-113
export function useKanban(pipelineId: string) {
  return useQuery({
    queryKey: dealKeys.kanban(pipelineId),
    queryFn: async () => {
      const response = await api.get<ApiResponse<KanbanResponse>>('/deals/kanban', {
        params: { pipelineId },
      });
      return response.data.data;
    },
    enabled: !!pipelineId,
  });
}
```

**Application to Trade-Ins:**

1. **Create TradeInStatusBadge:**

```typescript
// TradeInStatusBadge.tsx
const STATUS_CONFIG: Record<TradeInStatus, { label: string; variant: BadgeVariant }> = {
  PENDING: { label: 'Pending Appraisal', variant: 'secondary' },
  APPRAISED: { label: 'Appraised', variant: 'default' },
  APPROVED: { label: 'Approved', variant: 'default' },
  COMPLETED: { label: 'Completed', variant: 'outline' },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
};

export function TradeInStatusBadge({ tradeInId, status, editable = false }: Props) {
  const updateStatus = useUpdateTradeInStatus();
  // ... same pattern as VehicleStatusBadge
}
```

2. **Create Kanban Board for Trade-Ins:**

```typescript
// useTradeIns.ts
export function useTradeInKanban(branchId?: string) {
  return useQuery({
    queryKey: ['trade-ins', 'kanban', branchId],
    queryFn: async () => {
      const response = await api.get('/automotive/trade-ins/kanban', {
        params: { branchId },
      });
      return response.data.data;
    },
    enabled: !!branchId,
  });
}
```

3. **Kanban Component:**

```tsx
// TradeInKanban.tsx
export function TradeInKanban({ branchId }: Props) {
  const { data, isLoading } = useTradeInKanban(branchId);

  if (isLoading) return <Skeleton />;

  return (
    <div className="grid grid-cols-5 gap-4">
      {data.stages.map(stage => (
        <div key={stage.id} className="space-y-2">
          <div className="flex items-center justify-between">
            <h3>{stage.name}</h3>
            <Badge variant="secondary">{stage.tradeInsCount}</Badge>
          </div>
          {stage.tradeIns.map(tradeIn => (
            <TradeInCard key={tradeIn.id} tradeIn={tradeIn} />
          ))}
        </div>
      ))}
    </div>
  );
}
```

**Confidence:** HIGH - Pattern is well-established and directly applicable

---

## 6. Contact Linking Patterns

### Pattern: DealContact with Roles

**Location:** Deal model in `schema.prisma` and `deal.service.ts`

**What it provides:**
- Many-to-many relationship (Deal ↔ Contact)
- Role field for relationship context
- isPrimary flag for main contact
- Automatic primary enforcement

**Code Example - DealContact Model:**

```prisma
// From schema.prisma:487-502
model DealContact {
  id        String   @id @default(uuid())
  dealId    String   @map("deal_id")
  contactId String   @map("contact_id")
  role      String?
  isPrimary Boolean  @default(false) @map("is_primary")
  createdAt DateTime @default(now()) @map("created_at")

  deal    Deal    @relation(fields: [dealId], references: [id], onDelete: Cascade)
  contact Contact @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@unique([dealId, contactId])
  @@index([dealId])
  @@index([contactId])
  @@map("deal_contacts")
}
```

**Code Example - Primary Enforcement:**

```typescript
// From deal.service.ts:63-81
function ensureOnePrimary<T extends { isPrimary?: boolean }>(items: T[]): T[] {
  if (items.length === 0) return items;

  const hasPrimary = items.some(i => i.isPrimary);
  if (!hasPrimary) {
    // Make first item primary
    items[0] = { ...items[0], isPrimary: true };
  }

  // Ensure only one primary
  let foundPrimary = false;
  return items.map(item => {
    if (item.isPrimary && !foundPrimary) {
      foundPrimary = true;
      return item;
    }
    return { ...item, isPrimary: false };
  });
}
```

**Code Example - Creating with Contacts:**

```typescript
// From deal.service.ts:365-393
if (data.contacts && data.contacts.length > 0) {
  // Verify all contacts exist and belong to tenant
  const contactIds = data.contacts.map(c => c.contactId);
  const validContacts = await prisma.contact.findMany({
    where: { id: { in: contactIds }, tenantId, deletedAt: null },
    select: { id: true, companyId: true },
  });

  if (validContacts.length !== contactIds.length) {
    const validIds = new Set(validContacts.map(c => c.id));
    const invalidIds = contactIds.filter(id => !validIds.has(id));
    throw new BadRequestError(`Invalid contact IDs: ${invalidIds.join(', ')}`);
  }

  // Verify all contacts belong to the same company
  const companyIds = new Set(validContacts.map(c => c.companyId).filter(Boolean));
  if (companyIds.size > 1) {
    throw new BadRequestError('All contacts must belong to the same company');
  }

  // If company is set on deal, verify contacts belong to that company
  if (data.companyId && companyIds.size > 0 && !companyIds.has(data.companyId)) {
    throw new BadRequestError('Contacts must belong to the company specified for this deal');
  }

  contactsToCreate = ensureOnePrimary(data.contacts);
}
```

**Code Example - Include Pattern:**

```typescript
// From deal.service.ts:219-231
dealContacts: {
  include: {
    contact: { select: { id: true, firstName: true, lastName: true, email: true } },
  },
  orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
},
```

**Application to Trade-Ins:**

Trade-ins are simpler - typically single contact (owner), but pattern still valuable:

1. **TradeInContact Model:**

```prisma
// Add to schema.prisma
model TradeInContact {
  id        String   @id @default(uuid())
  tradeInId String   @map("trade_in_id")
  contactId String   @map("contact_id")
  role      String?  // "Owner", "Co-owner", "Representative"
  isPrimary Boolean  @default(false) @map("is_primary")
  createdAt DateTime @default(now()) @map("created_at")

  tradeIn TradeIn @relation(fields: [tradeInId], references: [id], onDelete: Cascade)
  contact Contact @relation(fields: [contactId], references: [id], onDelete: Cascade)

  @@unique([tradeInId, contactId])
  @@index([tradeInId])
  @@index([contactId])
  @@map("trade_in_contacts")
}
```

2. **Service Method:**

```typescript
async create(request: FastifyRequest, data: CreateTradeInInput): Promise<TradeInResponse> {
  // ... validation ...

  let contactsToCreate: TradeInContactInput[] = [];
  if (data.contacts && data.contacts.length > 0) {
    // Verify contacts exist (same pattern as deals)
    const contactIds = data.contacts.map(c => c.contactId);
    const validContacts = await prisma.contact.findMany({
      where: { id: { in: contactIds }, tenantId, deletedAt: null },
    });

    if (validContacts.length !== contactIds.length) {
      throw new BadRequestError('Invalid contact IDs');
    }

    contactsToCreate = ensureOnePrimary(data.contacts);
  } else if (data.contactId) {
    // Single contact (backward compatible)
    contactsToCreate = [{ contactId: data.contactId, isPrimary: true }];
  }

  const tradeIn = await prisma.tradeIn.create({
    data: {
      // ... other fields ...
      tradeInContacts: {
        create: contactsToCreate.map(c => ({
          contactId: c.contactId,
          role: c.role,
          isPrimary: c.isPrimary,
        })),
      },
    },
    include: {
      tradeInContacts: {
        include: {
          contact: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
      },
    },
  });

  return toTradeInResponse(tradeIn);
}
```

**Confidence:** HIGH - Pattern is proven and maps perfectly to trade-in use case

---

## 7. Existing Hooks Patterns

### Pattern: useBranches / useVehicles

**Location:** `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useBranches.ts` and `useVehicles.ts`

**What it provides:**
- React Query hooks for CRUD operations
- Query key management
- Optimistic updates
- Cache invalidation
- Pagination support

**Code Example - useBranches:**

```typescript
// From useBranches.ts:7-14
export const branchKeys = {
  all: ['branches'] as const,
  lists: () => [...branchKeys.all, 'list'] as const,
  list: (params: BranchListParams) => [...branchKeys.lists(), params] as const,
  details: () => [...branchKeys.all, 'detail'] as const,
  detail: (id: string) => [...branchKeys.details(), id] as const,
  staff: (branchId: string) => [...branchKeys.detail(branchId), 'staff'] as const,
};

// List branches
export function useBranches(params: BranchListParams = {}) {
  return useQuery({
    queryKey: branchKeys.list(params),
    queryFn: async () => {
      const response = await api.get<BranchesListResponse>('/automotive/branches', { params });
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<Branch>;
    },
  });
}

// Get single branch
export function useBranch(id: string) {
  return useQuery({
    queryKey: branchKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { branch: Branch } }>(`/automotive/branches/${id}`);
      return response.data.data.branch;
    },
    enabled: !!id,
  });
}

// Create branch
export function useCreateBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateBranchInput) => {
      const response = await api.post<{ success: boolean; data: { branch: Branch } }>('/automotive/branches', data);
      return response.data.data.branch;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() });
    },
  });
}

// Update branch
export function useUpdateBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBranchInput }) => {
      const response = await api.patch<{ success: boolean; data: { branch: Branch } }>(`/automotive/branches/${id}`, data);
      return response.data.data.branch;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() });
      queryClient.invalidateQueries({ queryKey: branchKeys.detail(data.id) });
    },
  });
}

// Delete branch
export function useDeleteBranch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/automotive/branches/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: branchKeys.lists() });
    },
  });
}
```

**Code Example - useVehicles:**

```typescript
// From useVehicles.ts:6-124
const VEHICLES_KEY = 'vehicles';

export function useVehicles(params: VehicleListParams = {}) {
  return useQuery({
    queryKey: [VEHICLES_KEY, params],
    queryFn: async () => {
      const response = await api.get<VehiclesListResponse>('/automotive/vehicles', { params });
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<Vehicle>;
    },
  });
}

export function useVehicle(id: string) {
  return useQuery({
    queryKey: [VEHICLES_KEY, id],
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { vehicle: Vehicle } }>(`/automotive/vehicles/${id}`);
      return response.data.data.vehicle;
    },
    enabled: !!id,
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateVehicleInput) => {
      const response = await api.post<{ success: boolean; data: { vehicle: Vehicle } }>('/automotive/vehicles', data);
      return response.data.data.vehicle;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
    },
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateVehicleInput }) => {
      const response = await api.patch<{ success: boolean; data: { vehicle: Vehicle } }>(`/automotive/vehicles/${id}`, data);
      return response.data.data.vehicle;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY, id] });
    },
  });
}

export function useUpdateVehicleStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: VehicleStatus; notes?: string }) => {
      const response = await api.patch<{ success: boolean; data: { vehicle: Vehicle } }>(`/automotive/vehicles/${id}/status`, { status, notes });
      return response.data.data.vehicle;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY] });
      queryClient.invalidateQueries({ queryKey: [VEHICLES_KEY, id] });
    },
  });
}
```

**Application to Trade-Ins:**

Create `useTradeIns.ts` following the exact same pattern:

```typescript
// useTradeIns.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import type { TradeIn, TradeInListParams, CreateTradeInInput, UpdateTradeInInput, TradeInStatus } from '@/types/trade-in';
import type { PaginatedResponse } from '@/types/api';

// Query keys
export const tradeInKeys = {
  all: ['trade-ins'] as const,
  lists: () => [...tradeInKeys.all, 'list'] as const,
  list: (params: TradeInListParams) => [...tradeInKeys.lists(), params] as const,
  details: () => [...tradeInKeys.all, 'detail'] as const,
  detail: (id: string) => [...tradeInKeys.details(), id] as const,
  appraisals: (id: string) => [...tradeInKeys.detail(id), 'appraisals'] as const,
  kanban: (branchId?: string) => [...tradeInKeys.all, 'kanban', branchId] as const,
};

export function useTradeIns(params: TradeInListParams = {}) {
  return useQuery({
    queryKey: tradeInKeys.list(params),
    queryFn: async () => {
      const response = await api.get<TradeInsListResponse>('/automotive/trade-ins', { params });
      return {
        success: response.data.success,
        data: response.data.data,
        pagination: response.data.meta,
      } as PaginatedResponse<TradeIn>;
    },
  });
}

export function useTradeIn(id: string) {
  return useQuery({
    queryKey: tradeInKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { tradeIn: TradeIn } }>(`/automotive/trade-ins/${id}`);
      return response.data.data.tradeIn;
    },
    enabled: !!id,
  });
}

export function useCreateTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: CreateTradeInInput) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>('/automotive/trade-ins', data);
      return response.data.data.tradeIn;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
    },
  });
}

export function useUpdateTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateTradeInInput }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(`/automotive/trade-ins/${id}`, data);
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useUpdateTradeInStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: TradeInStatus; notes?: string }) => {
      const response = await api.patch<{ success: boolean; data: { tradeIn: TradeIn } }>(`/automotive/trade-ins/${id}/status`, { status, notes });
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.kanban() });
    },
  });
}

export function useApproveTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(`/automotive/trade-ins/${id}/approve`, { notes });
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useRejectTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn } }>(`/automotive/trade-ins/${id}/reject`, { reason });
      return response.data.data.tradeIn;
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(id) });
    },
  });
}

export function useConvertTradeIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<{ success: boolean; data: { tradeIn: TradeIn; vehicle: Vehicle } }>(`/automotive/trade-ins/${id}/convert`);
      return response.data.data;
    },
    onSuccess: ({ tradeIn }) => {
      queryClient.invalidateQueries({ queryKey: tradeInKeys.lists() });
      queryClient.invalidateQueries({ queryKey: tradeInKeys.detail(tradeIn.id) });
      queryClient.invalidateQueries({ queryKey: ['vehicles'] }); // Refresh vehicles list
    },
  });
}
```

**Confidence:** HIGH - Pattern is proven and consistent across codebase

---

## 8. Form Patterns with Validation

### Pattern: VehicleForm with Zod

**Location:** `/Users/joecronje/zorah_crm/frontend/src/components/vehicles/VehicleForm.tsx` and `vehicle-form-schema.ts`

**What it provides:**
- React Hook Form integration
- Zod schema validation
- Tabbed form layout
- Conditional validation
- Transform/preprocessing (e.g., VIN uppercase)
- Field descriptions and help text

**Code Example - VIN Validation:**

```typescript
// From vehicle-form-schema.ts:4-21
const vinRegex = /^[A-HJ-NPR-Z0-9]{17}$/i;

const vinValidation = z.string()
  .transform(val => val?.toUpperCase().trim())
  .refine(
    val => !val || val.length === 0 || val.length === 17,
    'VIN must be exactly 17 characters'
  )
  .refine(
    val => !val || val.length === 0 || !/[IOQ]/i.test(val),
    'VIN cannot contain letters I, O, or Q'
  )
  .refine(
    val => !val || val.length === 0 || vinRegex.test(val),
    'VIN must contain only letters (except I, O, Q) and numbers'
  )
  .optional()
  .nullable();

export const vehicleFormSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  stockNumber: z.string()
    .max(20, 'Stock number must be 20 characters or less')
    .optional()
    .nullable()
    .transform(val => val?.trim() || null),
  vin: vinValidation,
  // ... other fields
});
```

**Code Example - Form Component:**

```typescript
// From VehicleForm.tsx:27-42
export function VehicleForm({ defaultValues, onSubmit, onCancel, isLoading }: VehicleFormProps) {
  const { data: branchesData } = useBranches({ limit: 100 });
  const branches = branchesData?.data || [];

  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: {
      mileage: 0,
      mileageUnit: 'km',
      currency: 'ZAR',
      status: 'IN_STOCK',
      features: [],
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic">Basic Info</TabsTrigger>
            <TabsTrigger value="specs">Specifications</TabsTrigger>
            <TabsTrigger value="pricing">Pricing</TabsTrigger>
            <TabsTrigger value="other">Other</TabsTrigger>
          </TabsList>

          {/* Field groups in tabs ... */}
        </Tabs>
      </form>
    </Form>
  );
}
```

**Application to Trade-Ins:**

Create `TradeInAppraisalForm` using same pattern:

```typescript
// trade-in-appraisal-schema.ts
export const tradeInAppraisalSchema = z.object({
  // Vehicle info (similar to VehicleForm)
  vin: vinValidation,
  make: z.string().min(1, 'Make is required'),
  model: z.string().min(1, 'Model is required'),
  year: z.coerce.number().int().min(1900),
  mileage: z.coerce.number().int().min(0),

  // Condition assessment
  exteriorCondition: z.enum(['Excellent', 'Good', 'Fair', 'Poor']),
  interiorCondition: z.enum(['Excellent', 'Good', 'Fair', 'Poor']),
  mechanicalCondition: z.enum(['Excellent', 'Good', 'Fair', 'Poor']),
  hasServiceHistory: z.boolean().default(false),
  hasDamage: z.boolean().default(false),
  damageDescription: z.string().optional().nullable(),

  // Valuation
  marketValue: z.coerce.number().min(0).optional().nullable(),
  offeredValue: z.coerce.number().min(0, 'Offered value is required'),
  acceptedValue: z.coerce.number().min(0).optional().nullable(),

  // Notes
  appraisalNotes: z.string().optional().nullable(),

  // Conditional validation: damageDescription required if hasDamage
}).refine(
  (data) => !data.hasDamage || (data.damageDescription && data.damageDescription.length > 0),
  {
    message: 'Damage description is required when damage is indicated',
    path: ['damageDescription'],
  }
);

export type TradeInAppraisalValues = z.infer<typeof tradeInAppraisalSchema>;
```

```typescript
// TradeInAppraisalForm.tsx
export function TradeInAppraisalForm({ defaultValues, onSubmit, onCancel, isLoading }: Props) {
  const form = useForm<TradeInAppraisalValues>({
    resolver: zodResolver(tradeInAppraisalSchema),
    defaultValues: {
      hasServiceHistory: false,
      hasDamage: false,
      ...defaultValues,
    },
  });

  // Watch hasDamage for conditional rendering
  const hasDamage = form.watch('hasDamage');

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Tabs defaultValue="vehicle" className="w-full">
          <TabsList>
            <TabsTrigger value="vehicle">Vehicle Info</TabsTrigger>
            <TabsTrigger value="condition">Condition</TabsTrigger>
            <TabsTrigger value="valuation">Valuation</TabsTrigger>
          </TabsList>

          <TabsContent value="vehicle">
            {/* VIN, make, model, year, mileage */}
          </TabsContent>

          <TabsContent value="condition">
            {/* Exterior/Interior/Mechanical condition */}

            {/* Damage checkbox */}
            <FormField
              control={form.control}
              name="hasDamage"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel>Vehicle has damage</FormLabel>
                </FormItem>
              )}
            />

            {/* Conditional damage description */}
            {hasDamage && (
              <FormField
                control={form.control}
                name="damageDescription"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Damage Description *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe any damage, dents, scratches..."
                        {...field}
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </TabsContent>

          <TabsContent value="valuation">
            {/* Market value, offered value, notes */}
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2">
          {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Appraisal'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
```

**Confidence:** HIGH - Pattern is comprehensive and handles complex validation scenarios

---

## Summary of Reusable Patterns

| Pattern | Location | Reusability | Gaps |
|---------|----------|-------------|------|
| **Pipeline/Workflow** | deals + pipelines modules | HIGH - Copy stage history pattern | None |
| **Approval Patterns** | N/A | NONE - Build new | Need approval model + thresholds |
| **Entity Conversion** | N/A | NONE - Build new | Need conversion service method |
| **Notifications** | notifications module | HIGH - Add new event types | None |
| **Frontend Workflow** | VehicleStatusBadge + Kanban | HIGH - Copy status badge | None |
| **Contact Linking** | DealContact model | HIGH - Copy multi-contact pattern | None |
| **API Hooks** | useBranches/useVehicles | HIGH - Follow same pattern | None |
| **Form Validation** | VehicleForm + Zod | HIGH - Copy tabbed form + conditional validation | None |

**Overall Assessment:**

- **80% of patterns are reusable** - Well-established patterns for workflow, notifications, forms, and frontend
- **20% needs new code** - Approval workflows and entity conversion are new features
- **Code quality is HIGH** - Consistent patterns, good separation of concerns, comprehensive error handling
- **Documentation quality is MEDIUM** - Code is readable but lacks inline comments on complex logic

---

## Recommendations for Implementation

### 1. Start with Schema Design
Copy these models as templates:
- `DealStageHistory` → `TradeInStageHistory`
- `DealContact` → `TradeInContact`
- `VehicleMediaItem` → `TradeInMediaItem`

### 2. Reuse Service Patterns
Copy these service methods:
- `deal.service.ts:moveStage()` → `trade-in.service.ts:moveStage()`
- `deal.service.ts:getKanban()` → `trade-in.service.ts:getKanban()`
- `deal.service.ts:ensureOnePrimary()` → Use as-is for contacts

### 3. Build New Approval Logic
Create from scratch:
- `TradeInApproval` model
- `requestApproval()` / `approve()` / `reject()` methods
- Threshold checking logic
- Manager notification flow

### 4. Build Conversion Logic
Create from scratch:
- `convertToVehicle()` transaction method
- Media copying logic
- Source tracking fields
- Bidirectional linking

### 5. Extend Notification System
Add new event types (copy pattern):
- `trade_in_submitted`
- `trade_in_appraised`
- `trade_in_approved`
- `trade_in_rejected`
- `trade_in_approval_requested`
- `trade_in_converted`

### 6. Copy Frontend Patterns Exactly
- `useVehicles.ts` → `useTradeIns.ts` (100% template)
- `VehicleStatusBadge.tsx` → `TradeInStatusBadge.tsx`
- `VehicleForm.tsx` → `TradeInAppraisalForm.tsx`

### 7. Test Coverage
Copy test patterns from:
- `vehicle.service.test.ts` for service tests
- `branch-staff.service.test.ts` for multi-entity tests

---

## Files to Reference During Implementation

### Backend Patterns
- `/Users/joecronje/zorah_crm/backend/src/modules/deals/deal.service.ts` (lines 736-844: stage movement)
- `/Users/joecronje/zorah_crm/backend/src/modules/deals/deal.service.ts` (lines 365-463: multi-contact creation)
- `/Users/joecronje/zorah_crm/backend/src/modules/notifications/notification-dispatcher.service.ts` (entire file)
- `/Users/joecronje/zorah_crm/backend/src/modules/automotive/vehicle/vehicle.service.ts` (entire file)
- `/Users/joecronje/zorah_crm/backend/prisma/schema.prisma` (lines 522-534: DealStageHistory)
- `/Users/joecronje/zorah_crm/backend/prisma/schema.prisma` (lines 487-502: DealContact)

### Frontend Patterns
- `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useVehicles.ts` (entire file)
- `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useBranches.ts` (entire file)
- `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useDeals.ts` (lines 102-113: kanban)
- `/Users/joecronje/zorah_crm/frontend/src/components/vehicles/VehicleStatusBadge.tsx` (entire file)
- `/Users/joecronje/zorah_crm/frontend/src/components/vehicles/VehicleForm.tsx` (entire file)
- `/Users/joecronje/zorah_crm/frontend/src/components/vehicles/vehicle-form-schema.ts` (entire file)

---

**Research completed:** 2026-01-22
**Next step:** Use these patterns to create detailed implementation plans for Phase 3 tasks
