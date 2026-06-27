# Plan: 04-04 Contact Branch Assignment

**Phase:** 4 - Enhanced Deals
**Sequence:** 4 of 6
**Estimated Tasks:** 5
**Risk Level:** Low (nullable field, optional UI)

---

## Goal

Allow contacts to be associated with a primary branch. This enables branch-level customer segmentation and filtering. The feature is completely optional and hidden for non-automotive tenants.

---

## Prerequisites

- Plan 04-01 complete (primaryBranchId FK exists on Contact)
- Branch entity exists with API
- useAutomotiveEnabled hook exists

---

## Context

### Contact Model After Plan 04-01
```prisma
model Contact {
  // ... existing fields ...
  primaryBranchId       String?            @map("primary_branch_id")
  primaryBranch         Branch?            @relation(fields: [primaryBranchId], references: [id])
}
```

### Use Case
Sales reps at Branch A should be able to:
1. Assign customers they work with to Branch A
2. Filter contact list to show only their branch's customers
3. See which branch a contact belongs to at a glance

Corporate users should be able to:
1. See all contacts across all branches
2. Filter by any branch
3. Reassign contacts between branches

---

## Tasks

### Task 1: Update backend Contact schema

**File:** `backend/src/modules/contacts/contact.schema.ts`

**Add to CreateContactInput:**
```typescript
const createContactSchema = z.object({
  // ... existing fields ...
  primaryBranchId: z.string().uuid().optional().nullable(),
});
```

**Add to UpdateContactInput:**
```typescript
const updateContactSchema = z.object({
  // ... existing fields ...
  primaryBranchId: z.string().uuid().optional().nullable(),
});
```

**Add to ContactResponse:**
```typescript
export interface ContactResponse {
  // ... existing fields ...
  primaryBranchId: string | null;
  primaryBranch?: {
    id: string;
    name: string;
    code: string;
  };
}
```

**Add to ListContactsQuery:**
```typescript
const listContactsQuerySchema = z.object({
  // ... existing filters ...
  branchId: z.string().uuid().optional(), // Filter by primary branch
});
```

**Verification:**
- [ ] Schema compiles
- [ ] New fields are optional/nullable
- [ ] Filter parameter accepts branchId

---

### Task 2: Update backend Contact service

**File:** `backend/src/modules/contacts/contact.service.ts`

**Update contactInclude constant:**
```typescript
const contactInclude = {
  // ... existing includes ...
  primaryBranch: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
};
```

**Update toContactResponse function:**
```typescript
function toContactResponse(contact: {
  // ... existing fields ...
  primaryBranchId: string | null;
  primaryBranch?: {
    id: string;
    name: string;
    code: string;
  } | null;
}): ContactResponse {
  return {
    // ... existing fields ...
    primaryBranchId: contact.primaryBranchId,
    primaryBranch: contact.primaryBranch ?? undefined,
  };
}
```

**Update list method** to support branch filter:
```typescript
async list(request: FastifyRequest, query: ListContactsQuery): Promise<ContactListResponse> {
  const tenantId = request.tenant!.id;
  const { page, limit, sortBy, sortOrder, branchId, ...filters } = query;

  const where: Record<string, unknown> = {
    tenantId,
    deletedAt: null,
  };

  // Add branch filter if provided
  if (branchId) {
    where.primaryBranchId = branchId;
  }

  // ... rest of existing filters ...
}
```

**Update create method** to validate branch:
```typescript
async create(request: FastifyRequest, data: CreateContactInput): Promise<ContactResponse> {
  const tenantId = request.tenant!.id;

  // Validate branch if provided
  if (data.primaryBranchId) {
    const branch = await prisma.branch.findFirst({
      where: { id: data.primaryBranchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', data.primaryBranchId);
    }
  }

  // ... rest of create logic ...
}
```

**Update update method** to validate branch:
```typescript
async update(request: FastifyRequest, id: string, data: UpdateContactInput): Promise<ContactResponse> {
  // ... existing validation ...

  // Validate branch if provided
  if (data.primaryBranchId !== undefined && data.primaryBranchId !== null) {
    const branch = await prisma.branch.findFirst({
      where: { id: data.primaryBranchId, tenantId, deletedAt: null },
    });
    if (!branch) {
      throw new NotFoundError('Branch', data.primaryBranchId);
    }
  }

  // ... rest of update logic ...
}
```

**Verification:**
- [ ] Contact response includes primaryBranch
- [ ] Branch filter works on list
- [ ] Invalid branchId returns 404
- [ ] Can clear branch by setting to null

---

### Task 3: Update frontend Contact types

**File:** `frontend/src/types/api.ts`

**Update Contact interface:**
```typescript
export interface Contact {
  // ... existing fields ...
  primaryBranchId: string | null;
  primaryBranch?: {
    id: string;
    name: string;
    code: string;
  };
}

export interface CreateContactData {
  // ... existing fields ...
  primaryBranchId?: string | null;
}

export interface UpdateContactData {
  // ... existing fields ...
  primaryBranchId?: string | null;
}

export interface ContactsQueryParams {
  // ... existing fields ...
  branchId?: string;
}
```

**Verification:**
- [ ] Types compile
- [ ] No type errors in existing components

---

### Task 4: Add branch selector to ContactForm (automotive only)

**File:** `frontend/src/components/contacts/ContactForm.tsx`

**Import hooks:**
```typescript
import { useBranches } from '@/hooks/api/useBranches';
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled';
```

**Add branch selector (conditional):**
```typescript
function ContactForm({ contact, onSubmit, isLoading }) {
  const isAutomotive = useAutomotiveEnabled();
  const { data: branchesData } = useBranches(
    { limit: 100 },
    { enabled: isAutomotive }
  );
  const branches = branchesData?.data || [];

  // ... existing form setup ...

  return (
    <Form {...form}>
      {/* ... existing fields ... */}

      {/* Branch selector - only for automotive tenants */}
      {isAutomotive && (
        <FormField
          control={form.control}
          name="primaryBranchId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Primary Branch</FormLabel>
              <Select
                onValueChange={(value) => field.onChange(value === '_none' ? null : value)}
                value={field.value || '_none'}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select branch (optional)" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="_none">No branch assigned</SelectItem>
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.id}>
                      {branch.name} ({branch.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Assign this contact to a dealership branch
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {/* ... rest of form ... */}
    </Form>
  );
}
```

**Verification:**
- [ ] Branch selector appears for automotive tenants
- [ ] Branch selector hidden for non-automotive tenants
- [ ] Can select, change, and clear branch
- [ ] Form submits with correct primaryBranchId

---

### Task 5: Add branch filter to Contacts page (automotive only)

**File:** `frontend/src/pages/Contacts.tsx`

**Import hooks:**
```typescript
import { useBranches } from '@/hooks/api/useBranches';
import { useAutomotiveEnabled } from '@/hooks/useAutomotiveEnabled';
```

**Add branch filter:**
```typescript
function ContactsPage() {
  const isAutomotive = useAutomotiveEnabled();
  const [branchFilter, setBranchFilter] = useState<string | undefined>();
  const { data: branchesData } = useBranches(
    { limit: 100 },
    { enabled: isAutomotive }
  );
  const branches = branchesData?.data || [];

  const { data: contactsData, isLoading } = useContacts({
    page,
    limit,
    search,
    branchId: branchFilter,
    // ... other filters ...
  });

  return (
    <PageContainer>
      {/* Filters section */}
      <div className="flex gap-4 mb-4">
        {/* ... existing filters ... */}

        {/* Branch filter - only for automotive tenants */}
        {isAutomotive && (
          <Select
            value={branchFilter || '_all'}
            onValueChange={(value) => setBranchFilter(value === '_all' ? undefined : value)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All branches</SelectItem>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* ... rest of page ... */}
    </PageContainer>
  );
}
```

**Add branch badge to contact row/card:**
```typescript
// In contact table row or card component
{contact.primaryBranch && (
  <Badge variant="outline" className="ml-2">
    {contact.primaryBranch.code}
  </Badge>
)}
```

**Verification:**
- [ ] Branch filter appears for automotive tenants
- [ ] Branch filter hidden for non-automotive tenants
- [ ] Filtering by branch works correctly
- [ ] "All branches" shows all contacts
- [ ] Branch badge appears on contacts with branch

---

## Files Modified

| File | Change |
|------|--------|
| `backend/src/modules/contacts/contact.schema.ts` | Add primaryBranchId to schemas |
| `backend/src/modules/contacts/contact.service.ts` | Add branch include, validation, filter |
| `frontend/src/types/api.ts` | Add primaryBranch to Contact type |
| `frontend/src/components/contacts/ContactForm.tsx` | Add branch selector (automotive only) |
| `frontend/src/pages/Contacts.tsx` | Add branch filter (automotive only) |

---

## Testing Checklist

**Backend:**
- [ ] Contact response includes primaryBranch when set
- [ ] Branch validation on create
- [ ] Branch validation on update
- [ ] Branch filter on list
- [ ] Can set branch to null

**Frontend - Automotive:**
- [ ] Branch selector visible on contact form
- [ ] Branch filter visible on contacts page
- [ ] Branch badge shows on contact cards
- [ ] Filter updates list correctly

**Frontend - Non-Automotive:**
- [ ] Branch selector NOT visible
- [ ] Branch filter NOT visible
- [ ] No errors or 404s from branch API calls

---

## Rollback Plan

If issues occur:
1. Remove conditional UI for branch selector/filter
2. Remove branch include from contact service
3. Remove branch filter from list query
4. Keep schema changes (safe - nullable field)

---

## Non-Automotive Impact: NONE

- All UI is conditional on `useAutomotiveEnabled()`
- Branch queries have `enabled: isAutomotive`
- Existing contacts have `primaryBranchId = null`
- Non-automotive tenants see exact same UI as before

---

*Plan created: 2026-01-22*
