# Plan: 04-03 Deal-TradeIn Integration

**Phase:** 4 - Enhanced Deals
**Sequence:** 3 of 6
**Estimated Tasks:** 6
**Risk Level:** Low (junction table already exists from Phase 3)

---

## Goal

Enable linking trade-ins to deals via the existing DealTradeIn junction table, display trade-in value calculations on deals, and calculate net deal value (sale price minus trade-in credit).

---

## Prerequisites

- Plan 04-01 complete (schema foundation)
- Phase 3 complete (TradeIn entity, DealTradeIn junction exists)
- TradeIn has offeredValue and acceptedValue fields

---

## Context

### Existing DealTradeIn Junction (from Phase 3)
```prisma
model DealTradeIn {
  id        String   @id @default(uuid())
  dealId    String   @map("deal_id")
  tradeInId String   @map("trade_in_id")
  isPrimary Boolean  @default(false) @map("is_primary")
  createdAt DateTime @default(now()) @map("created_at")

  deal    Deal    @relation(fields: [dealId], references: [id], onDelete: Cascade)
  tradeIn TradeIn @relation(fields: [tradeInId], references: [id], onDelete: Cascade)

  @@unique([dealId, tradeInId])
}
```

### TradeIn Value Fields
```prisma
model TradeIn {
  marketValue     Decimal?   // Third-party valuation
  offeredValue    Decimal?   // What dealer offered customer
  acceptedValue   Decimal?   // Final agreed value (may differ from offered)
  // ...
}
```

### Industry Standard: Trade-In Equity Calculation
```
Trade-In Credit = acceptedValue (or offeredValue if not yet accepted)
Net Deal Value = Vehicle Sale Price - Sum(Trade-In Credits)

If customer owes on trade-in:
  Trade-In Equity = acceptedValue - Loan Payoff Amount
  Positive Equity = Customer gets credit toward purchase
  Negative Equity = Rolled into new loan OR paid separately
```

Note: Payoff tracking is not in current scope. For MVP, we use acceptedValue as the credit.

---

## Tasks

### Task 1: Add DealTradeIn to Deal response

**File:** `backend/src/modules/deals/deal.schema.ts`

**Add to DealResponse type:**
```typescript
export interface DealTradeInResponse {
  id: string;
  tradeInId: string;
  isPrimary: boolean;
  tradeIn: {
    id: string;
    vin: string | null;
    registrationNo: string | null;
    make: string;
    model: string;
    year: number;
    mileage: number;
    offeredValue: number | null;
    acceptedValue: number | null;
    status: string;
  };
}

export interface DealResponse {
  // ... existing fields ...
  tradeIns: DealTradeInResponse[];
  tradeInTotal: number;  // Sum of all trade-in acceptedValue (or offeredValue)
  netDealValue: number;  // value - tradeInTotal
}
```

**Verification:**
- [ ] Types compile
- [ ] Response includes tradeIns array
- [ ] Calculated fields are defined

---

### Task 2: Update Deal service to include trade-ins

**File:** `backend/src/modules/deals/deal.service.ts`

**Update dealInclude constant:**
```typescript
const dealInclude = {
  // ... existing includes ...
  dealTradeIns: {
    include: {
      tradeIn: {
        select: {
          id: true,
          vin: true,
          registrationNo: true,
          make: true,
          model: true,
          year: true,
          mileage: true,
          offeredValue: true,
          acceptedValue: true,
          status: true,
        },
      },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }],
  },
};
```

**Update toDealResponse function:**
```typescript
function toDealResponse(deal: {
  // ... existing fields ...
  dealTradeIns?: {
    id: string;
    tradeInId: string;
    isPrimary: boolean;
    tradeIn: {
      id: string;
      vin: string | null;
      registrationNo: string | null;
      make: string;
      model: string;
      year: number;
      mileage: number;
      offeredValue: Decimal | null;
      acceptedValue: Decimal | null;
      status: string;
    };
  }[];
}): DealResponse {
  // Transform trade-ins
  const tradeIns: DealTradeInResponse[] = (deal.dealTradeIns || []).map(dt => ({
    id: dt.id,
    tradeInId: dt.tradeInId,
    isPrimary: dt.isPrimary,
    tradeIn: {
      id: dt.tradeIn.id,
      vin: dt.tradeIn.vin,
      registrationNo: dt.tradeIn.registrationNo,
      make: dt.tradeIn.make,
      model: dt.tradeIn.model,
      year: dt.tradeIn.year,
      mileage: dt.tradeIn.mileage,
      offeredValue: dt.tradeIn.offeredValue ? Number(dt.tradeIn.offeredValue) : null,
      acceptedValue: dt.tradeIn.acceptedValue ? Number(dt.tradeIn.acceptedValue) : null,
      status: dt.tradeIn.status,
    },
  }));

  // Calculate trade-in total (use acceptedValue, fall back to offeredValue)
  const tradeInTotal = tradeIns.reduce((sum, ti) => {
    const value = ti.tradeIn.acceptedValue ?? ti.tradeIn.offeredValue ?? 0;
    return sum + value;
  }, 0);

  // Calculate net deal value
  const dealValue = Number(deal.value);
  const netDealValue = dealValue - tradeInTotal;

  return {
    // ... existing fields ...
    tradeIns,
    tradeInTotal,
    netDealValue,
  };
}
```

**Verification:**
- [ ] Deal response includes tradeIns array
- [ ] tradeInTotal calculated correctly
- [ ] netDealValue calculated correctly
- [ ] Empty array for deals without trade-ins

---

### Task 3: Add trade-in link/unlink endpoints

**File:** `backend/src/modules/deals/deal.controller.ts`

**Add endpoints:**
```typescript
// POST /deals/:id/trade-in - Link trade-in to deal
async linkTradeIn(request: FastifyRequest, reply: FastifyReply) {
  const { id } = request.params as { id: string };
  const { tradeInId, isPrimary } = request.body as { tradeInId: string; isPrimary?: boolean };

  const deal = await this.dealService.linkTradeIn(request, id, tradeInId, isPrimary);
  return reply.send(success(deal));
}

// DELETE /deals/:id/trade-in/:tradeInId - Unlink trade-in from deal
async unlinkTradeIn(request: FastifyRequest, reply: FastifyReply) {
  const { id, tradeInId } = request.params as { id: string; tradeInId: string };

  const deal = await this.dealService.unlinkTradeIn(request, id, tradeInId);
  return reply.send(success(deal));
}
```

**File:** `backend/src/modules/deals/deal.service.ts`

**Add methods:**
```typescript
/**
 * Link a trade-in to a deal
 */
async linkTradeIn(
  request: FastifyRequest,
  dealId: string,
  tradeInId: string,
  isPrimary: boolean = false
): Promise<DealResponse> {
  const tenantId = request.tenant!.id;

  // Verify deal exists
  const deal = await prisma.deal.findFirst({
    where: { id: dealId, tenantId, deletedAt: null },
  });

  if (!deal) {
    throw new NotFoundError('Deal', dealId);
  }

  // Verify trade-in exists and belongs to tenant
  const tradeIn = await prisma.tradeIn.findFirst({
    where: { id: tradeInId, tenantId, deletedAt: null },
  });

  if (!tradeIn) {
    throw new NotFoundError('TradeIn', tradeInId);
  }

  // Check if trade-in already linked to another deal
  const existingLink = await prisma.dealTradeIn.findFirst({
    where: {
      tradeInId,
      NOT: { dealId },
    },
    include: { deal: { select: { name: true } } },
  });

  if (existingLink) {
    throw new BadRequestError(
      `Trade-in is already linked to deal "${existingLink.deal.name}"`
    );
  }

  // Use transaction to handle primary flag
  await prisma.$transaction(async (tx) => {
    // If setting as primary, unset other primaries
    if (isPrimary) {
      await tx.dealTradeIn.updateMany({
        where: { dealId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    // Create or update link (upsert pattern)
    await tx.dealTradeIn.upsert({
      where: {
        dealId_tradeInId: { dealId, tradeInId },
      },
      create: {
        dealId,
        tradeInId,
        isPrimary: isPrimary || false,
      },
      update: {
        isPrimary: isPrimary || false,
      },
    });

    // If this is the only trade-in, make it primary
    const count = await tx.dealTradeIn.count({ where: { dealId } });
    if (count === 1) {
      await tx.dealTradeIn.update({
        where: { dealId_tradeInId: { dealId, tradeInId } },
        data: { isPrimary: true },
      });
    }
  });

  // Fetch and return updated deal
  const updated = await prisma.deal.findFirst({
    where: { id: dealId },
    include: dealInclude,
  });

  return toDealResponse(updated!);
}

/**
 * Unlink a trade-in from a deal
 */
async unlinkTradeIn(
  request: FastifyRequest,
  dealId: string,
  tradeInId: string
): Promise<DealResponse> {
  const tenantId = request.tenant!.id;

  // Verify deal exists
  const deal = await prisma.deal.findFirst({
    where: { id: dealId, tenantId, deletedAt: null },
  });

  if (!deal) {
    throw new NotFoundError('Deal', dealId);
  }

  // Find and delete link
  const link = await prisma.dealTradeIn.findUnique({
    where: { dealId_tradeInId: { dealId, tradeInId } },
  });

  if (!link) {
    throw new BadRequestError('Trade-in is not linked to this deal');
  }

  await prisma.$transaction(async (tx) => {
    // Delete the link
    await tx.dealTradeIn.delete({
      where: { dealId_tradeInId: { dealId, tradeInId } },
    });

    // If deleted was primary, promote next one
    if (link.isPrimary) {
      const nextTradeIn = await tx.dealTradeIn.findFirst({
        where: { dealId },
        orderBy: { createdAt: 'asc' },
      });

      if (nextTradeIn) {
        await tx.dealTradeIn.update({
          where: { id: nextTradeIn.id },
          data: { isPrimary: true },
        });
      }
    }
  });

  // Fetch and return updated deal
  const updated = await prisma.deal.findFirst({
    where: { id: dealId },
    include: dealInclude,
  });

  return toDealResponse(updated!);
}
```

**File:** `backend/src/modules/deals/deal.routes.ts`

**Add routes:**
```typescript
fastify.post('/:id/trade-in', {
  schema: {
    params: idParamSchema,
    body: z.object({
      tradeInId: z.string().uuid(),
      isPrimary: z.boolean().optional(),
    }),
  },
}, controller.linkTradeIn.bind(controller));

fastify.delete('/:id/trade-in/:tradeInId', {
  schema: {
    params: z.object({
      id: z.string().uuid(),
      tradeInId: z.string().uuid(),
    }),
  },
}, controller.unlinkTradeIn.bind(controller));
```

**Verification:**
- [ ] POST /deals/:id/trade-in links trade-in
- [ ] DELETE /deals/:id/trade-in/:tradeInId unlinks trade-in
- [ ] Primary flag management works
- [ ] Cannot link trade-in already on another deal

---

### Task 4: Update frontend Deal types

**File:** `frontend/src/types/api.ts`

**Add types:**
```typescript
export interface DealTradeIn {
  id: string;
  tradeInId: string;
  isPrimary: boolean;
  tradeIn: {
    id: string;
    vin: string | null;
    registrationNo: string | null;
    make: string;
    model: string;
    year: number;
    mileage: number;
    offeredValue: number | null;
    acceptedValue: number | null;
    status: string;
  };
}

export interface Deal {
  // ... existing fields ...
  tradeIns: DealTradeIn[];
  tradeInTotal: number;
  netDealValue: number;
}
```

**Verification:**
- [ ] Types compile
- [ ] No type errors in existing Deal usages

---

### Task 5: Add frontend mutation hooks

**File:** `frontend/src/hooks/api/useDeals.ts`

**Add hooks:**
```typescript
export function useLinkTradeIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ dealId, tradeInId, isPrimary }: {
      dealId: string;
      tradeInId: string;
      isPrimary?: boolean;
    }) => {
      const response = await api.post(`/deals/${dealId}/trade-in`, { tradeInId, isPrimary });
      return response.data.data;
    },
    onSuccess: (data, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: ['deal', dealId] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['trade-ins'] });
    },
  });
}

export function useUnlinkTradeIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ dealId, tradeInId }: { dealId: string; tradeInId: string }) => {
      const response = await api.delete(`/deals/${dealId}/trade-in/${tradeInId}`);
      return response.data.data;
    },
    onSuccess: (data, { dealId }) => {
      queryClient.invalidateQueries({ queryKey: ['deal', dealId] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['trade-ins'] });
    },
  });
}
```

**Verification:**
- [ ] useLinkTradeIn hook works
- [ ] useUnlinkTradeIn hook works
- [ ] Both invalidate relevant queries

---

### Task 6: Add endpoint to list available trade-ins for deal

**File:** `backend/src/modules/automotive/trade-ins/trade-in.controller.ts`

**Add endpoint to list trade-ins not already linked to a deal:**
```typescript
// GET /automotive/trade-ins/available - List trade-ins available for linking
async listAvailableForDeal(request: FastifyRequest, reply: FastifyReply) {
  const tenantId = request.tenant!.id;
  const { search, contactId, excludeDealId } = request.query as {
    search?: string;
    contactId?: string;
    excludeDealId?: string;
  };

  const tradeIns = await this.tradeInService.listAvailableForDeal(
    tenantId,
    { search, contactId, excludeDealId }
  );

  return reply.send(success(tradeIns));
}
```

**File:** `backend/src/modules/automotive/trade-ins/trade-in.service.ts`

**Add method:**
```typescript
/**
 * List trade-ins that can be linked to a deal
 * Filters out those already linked to other deals
 */
async listAvailableForDeal(
  tenantId: string,
  filters: { search?: string; contactId?: string; excludeDealId?: string }
): Promise<TradeIn[]> {
  const { search, contactId, excludeDealId } = filters;

  const tradeIns = await prisma.tradeIn.findMany({
    where: {
      tenantId,
      deletedAt: null,
      status: { in: ['ACCEPTED', 'COMPLETED'] }, // Only accepted/completed trade-ins
      // Exclude trade-ins already linked to other deals
      NOT: {
        dealTradeIns: {
          some: excludeDealId
            ? { NOT: { dealId: excludeDealId } }
            : {},
        },
      },
      // Optional filters
      ...(search && {
        OR: [
          { vin: { contains: search, mode: 'insensitive' } },
          { registrationNo: { contains: search, mode: 'insensitive' } },
          { make: { contains: search, mode: 'insensitive' } },
          { model: { contains: search, mode: 'insensitive' } },
        ],
      }),
      ...(contactId && { contactId }),
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return tradeIns;
}
```

**File:** `frontend/src/hooks/api/useTradeIns.ts`

**Add hook:**
```typescript
export function useAvailableTradeIns(filters: {
  search?: string;
  contactId?: string;
  excludeDealId?: string;
  enabled?: boolean;
}) {
  const { search, contactId, excludeDealId, enabled = true } = filters;

  return useQuery({
    queryKey: ['trade-ins', 'available', { search, contactId, excludeDealId }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (contactId) params.append('contactId', contactId);
      if (excludeDealId) params.append('excludeDealId', excludeDealId);

      const response = await api.get(`/automotive/trade-ins/available?${params}`);
      return response.data.data;
    },
    enabled,
    staleTime: 30000,
  });
}
```

**Verification:**
- [ ] Endpoint returns trade-ins not linked to other deals
- [ ] Search filter works
- [ ] ContactId filter works
- [ ] ExcludeDealId allows linking to same deal

---

## Files Modified

| File | Change |
|------|--------|
| `backend/src/modules/deals/deal.schema.ts` | Add DealTradeInResponse type |
| `backend/src/modules/deals/deal.service.ts` | Include trade-ins, calculate totals, link/unlink methods |
| `backend/src/modules/deals/deal.controller.ts` | Add link/unlink endpoints |
| `backend/src/modules/deals/deal.routes.ts` | Add link/unlink routes |
| `backend/src/modules/automotive/trade-ins/trade-in.service.ts` | Add listAvailableForDeal |
| `backend/src/modules/automotive/trade-ins/trade-in.controller.ts` | Add available endpoint |
| `frontend/src/types/api.ts` | Add DealTradeIn type |
| `frontend/src/hooks/api/useDeals.ts` | Add link/unlink hooks |
| `frontend/src/hooks/api/useTradeIns.ts` | Add useAvailableTradeIns hook |

---

## Testing Checklist

**Linking:**
- [ ] Link trade-in to deal succeeds
- [ ] Link sets first trade-in as primary
- [ ] Link additional trade-in does not change primary
- [ ] Cannot link trade-in already on another deal

**Unlinking:**
- [ ] Unlink trade-in from deal succeeds
- [ ] Unlink primary promotes next as primary
- [ ] Error when unlinking non-linked trade-in

**Calculations:**
- [ ] tradeInTotal = sum of acceptedValue (or offeredValue)
- [ ] netDealValue = value - tradeInTotal
- [ ] Multiple trade-ins sum correctly
- [ ] Handles null values gracefully

**Non-Automotive:**
- [ ] Deals without trade-ins have empty array
- [ ] tradeInTotal = 0 for no trade-ins
- [ ] netDealValue = value when no trade-ins

---

## Rollback Plan

If issues occur:
1. Remove new endpoints from routes
2. Remove new methods from services
3. Remove new includes from dealInclude
4. Keep DealTradeIn junction (Phase 3 dependency)

---

## Non-Automotive Impact: NONE

- Existing deals have empty tradeIns array
- tradeInTotal defaults to 0
- netDealValue equals value when no trade-ins
- All new endpoints are under /deals (not /automotive) but require automotive tenant to have trade-ins

---

*Plan created: 2026-01-22*
