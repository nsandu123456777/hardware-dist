# Lint Warnings Fix Guide

> **Purpose:** This document provides a complete, actionable guide for fixing all 168 ESLint warnings in the frontend codebase. Created February 2026 after comprehensive analysis.

## Table of Contents

1. [Summary](#summary)
2. [Phase 1: Trivial Fixes](#phase-1-trivial-fixes)
3. [Phase 2: High Priority Bug Fixes](#phase-2-high-priority-bug-fixes)
4. [Phase 3: Catch Block Type Safety](#phase-3-catch-block-type-safety)
5. [Phase 4: Hook Dependency Structure](#phase-4-hook-dependency-structure)
6. [Phase 5: API Response Types](#phase-5-api-response-types)
7. [Phase 6: Intentional Suppressions](#phase-6-intentional-suppressions)
8. [Verification](#verification)

---

## Summary

| Category | Count | Action |
|----------|-------|--------|
| `no-useless-escape` | 2 | Fix - remove unnecessary escapes |
| `react-hooks/exhaustive-deps` (bugs) | 6 | Fix - add missing dependencies |
| `catch (error: any)` | 12 | Fix - use `unknown` with type guards |
| `react-hooks/exhaustive-deps` (structure) | 14 | Refactor - wrap in useMemo |
| API `any` responses | 8 | Fix - create response types |
| `no-empty-object-type` | 20 | Suppress - intentional pattern |
| `react-refresh/only-export-components` | 13 | Suppress - intentional co-location |
| Recharts `any` | 7 | Suppress - library limitation |
| Test file `any` | 19 | Suppress - test mocks |
| Other intentional `any` | ~10 | Suppress - documented reasons |

---

## Phase 1: Trivial Fixes

### 1.1 Fix `no-useless-escape` (2 warnings)

**File:** `src/components/ai-command-center/primitives/StreamingText.tsx`
**Line:** 39

```typescript
// BEFORE (line 39)
.replace(/^[\-\*] (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')

// AFTER
.replace(/^[-*] (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
```

**Explanation:** Inside character class `[...]`, `-` and `*` don't need escaping when not between characters.

---

## Phase 2: High Priority Bug Fixes

These are actual bugs causing stale closures or incorrect behavior.

### 2.1 FIClaimDocuments.tsx - Missing `uploadFile` dependency

**File:** `src/components/fi/FIClaimDocuments.tsx`
**Line:** ~199

```typescript
// BEFORE
const onDrop = useCallback(
  (acceptedFiles: File[]) => {
    acceptedFiles.forEach((file) => {
      uploadFile(file, selectedCategory)
    })
  },
  [selectedCategory, claimId]  // uploadFile missing!
)

// AFTER
const onDrop = useCallback(
  (acceptedFiles: File[]) => {
    acceptedFiles.forEach((file) => {
      uploadFile(file, selectedCategory)
    })
  },
  [selectedCategory, claimId, uploadFile]  // Added uploadFile
)
```

### 2.2 useAttachments.ts - Missing `uploadFile` dependency

**File:** `src/components/inbox/Composer/useAttachments.ts`
**Line:** ~242

```typescript
// BEFORE
const handleFileDrop = useCallback(
  async (files: File[]) => {
    for (const file of files) {
      await uploadFile(file)
    }
  },
  [maxFiles, attachments.length]  // uploadFile missing!
)

// AFTER
const handleFileDrop = useCallback(
  async (files: File[]) => {
    for (const file of files) {
      await uploadFile(file)
    }
  },
  [maxFiles, attachments.length, uploadFile]  // Added uploadFile
)
```

### 2.3 useAIHelpdesk.ts - Missing `handleStreamEvent` dependency

**File:** `src/hooks/api/useAIHelpdesk.ts`
**Line:** ~170

```typescript
// BEFORE
const askQuestion = useCallback(
  async (question: string, conversationId?: string) => {
    // ... uses handleStreamEvent
  },
  [options, queryClient]  // handleStreamEvent missing!
)

// AFTER
const askQuestion = useCallback(
  async (question: string, conversationId?: string) => {
    // ... uses handleStreamEvent
  },
  [options, queryClient, handleStreamEvent]  // Added handleStreamEvent
)
```

### 2.4 InvoiceDialogs.tsx - Missing dependencies in useEffect

**File:** `src/components/invoices/detail/InvoiceDialogs.tsx`
**Line:** ~113

```typescript
// BEFORE
useEffect(() => {
  if (sendDialogOpen && !greeting && !message && !signoff) {
    const defaults = getEmailDefaults()
    setGreeting(defaults.greeting)
    setMessage(defaults.message)
    setSignoff(defaults.signoff)
  }
}, [sendDialogOpen])  // Missing greeting, message, signoff, getEmailDefaults

// AFTER - Option A: Add all dependencies
useEffect(() => {
  if (sendDialogOpen && !greeting && !message && !signoff) {
    const defaults = getEmailDefaults()
    setGreeting(defaults.greeting)
    setMessage(defaults.message)
    setSignoff(defaults.signoff)
  }
}, [sendDialogOpen, greeting, message, signoff, getEmailDefaults])

// AFTER - Option B: Use ref to track initialization (preferred)
const initializedRef = useRef(false)

useEffect(() => {
  if (sendDialogOpen && !initializedRef.current) {
    initializedRef.current = true
    const defaults = getEmailDefaults()
    setGreeting(defaults.greeting)
    setMessage(defaults.message)
    setSignoff(defaults.signoff)
  }
  if (!sendDialogOpen) {
    initializedRef.current = false
  }
}, [sendDialogOpen, getEmailDefaults])
```

### 2.5 Deals.tsx - Wrap `handleMoveStage` in useCallback

**File:** `src/pages/Deals.tsx`
**Line:** ~162-219

```typescript
// BEFORE
const handleMoveStage = async (dealId: string, stageId: string) => {
  // ... implementation
}

const { handleDragEnd } = useKanbanDnd({
  onMoveItem: useCallback(
    async (dealId: string, stageId: string, index: number) => {
      await handleMoveStage(dealId, stageId)  // Uses non-memoized function
    },
    []  // handleMoveStage not stable!
  ),
})

// AFTER
const handleMoveStage = useCallback(
  async (dealId: string, stageId: string) => {
    // ... implementation
  },
  [moveDeal, queryClient]  // Add actual dependencies
)

const { handleDragEnd } = useKanbanDnd({
  onMoveItem: useCallback(
    async (dealId: string, stageId: string, index: number) => {
      await handleMoveStage(dealId, stageId)
    },
    [handleMoveStage]  // Now stable
  ),
})
```

### 2.6 ContactDetail.tsx - Wrap `openCreateActivity` in useCallback

**File:** `src/pages/ContactDetail.tsx`
**Line:** ~264 and ~361

```typescript
// BEFORE
function openCreateActivity(type: ActivityType): void {
  setCreateActivityType(type)
  setCreateActivityOpen(true)
}

// Later in useMemo that uses openCreateActivity...

// AFTER
const openCreateActivity = useCallback(
  (type: ActivityType): void => {
    setCreateActivityType(type)
    setCreateActivityOpen(true)
  },
  []  // State setters are stable
)

// Then add to useMemo dependencies where used
```

---

## Phase 3: Catch Block Type Safety

Replace all `catch (error: any)` with proper type handling. There are 12 instances across 6 files.

### Pattern to Apply

```typescript
// BEFORE
try {
  await someApiCall()
} catch (error: any) {
  toast.error(error.response?.data?.message || 'Operation failed')
}

// AFTER
try {
  await someApiCall()
} catch (error: unknown) {
  let message = 'Operation failed'
  if (error instanceof Error) {
    message = error.message
  } else if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error
  ) {
    const axiosError = error as { response?: { data?: { message?: string } } }
    message = axiosError.response?.data?.message || message
  }
  toast.error(message)
}
```

### Files to Update

| File | Lines | Count |
|------|-------|-------|
| `src/components/deals/FinanceApplicationDialog.tsx` | 163, 183, 196 | 3 |
| `src/components/parts/CreatePartDialog.tsx` | 20 | 1 |
| `src/components/parts/EditPartDialog.tsx` | 22 | 1 |
| `src/components/settings/ChatwootConnectionForm.tsx` | 61, 83 | 2 |
| `src/pages/CounterSales.tsx` | 232, 250 | 2 |
| `src/pages/vehicles/VehicleEdit.tsx` | 25 | 1 |

### Helper Function (Optional)

Create a utility to reduce repetition:

**File:** `src/lib/errors.ts` (create new)

```typescript
/**
 * Extracts error message from unknown error type
 * Handles Axios errors, standard Errors, and unknown objects
 */
export function getErrorMessage(error: unknown, fallback = 'An error occurred'): string {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === 'object' && error !== null) {
    // Axios error shape
    if ('response' in error) {
      const axiosError = error as { response?: { data?: { message?: string } } }
      if (axiosError.response?.data?.message) {
        return axiosError.response.data.message
      }
    }

    // Generic message property
    if ('message' in error && typeof (error as { message: unknown }).message === 'string') {
      return (error as { message: string }).message
    }
  }

  return fallback
}
```

Then use:
```typescript
import { getErrorMessage } from '@/lib/errors'

try {
  await someApiCall()
} catch (error: unknown) {
  toast.error(getErrorMessage(error, 'Failed to save'))
}
```

---

## Phase 4: Hook Dependency Structure

These warnings indicate objects/arrays being created on every render, causing unnecessary re-computations.

### Pattern to Fix

```typescript
// BEFORE - Creates new array reference every render
const items = data?.items || []
const filtered = useMemo(() => filterItems(items), [items])

// AFTER - Stabilize the extraction
const items = useMemo(() => data?.items || [], [data?.items])
const filtered = useMemo(() => filterItems(items), [items])
```

### Files to Update

| File | Line | Variable | Fix |
|------|------|----------|-----|
| `src/components/automotive/FIProductCombobox.tsx` | 75 | `products` | Wrap in useMemo |
| `src/components/contacts/ContactCombobox.tsx` | 105 | `contacts` | Wrap in useMemo |
| `src/components/deals/DealCombobox.tsx` | 68 | `deals` | Wrap in useMemo |
| `src/components/deals/MultiAssigneeSelector.tsx` | 67 | `allTeamMembers` | Wrap in useMemo |
| `src/components/deals/MultiContactSelector.tsx` | 81 | `contacts` | Wrap in useMemo |
| `src/components/email-templates/EmailPreview.tsx` | 254-255 | `mergedBranding`, `mergedSampleData` | Wrap both in useMemo |
| `src/components/fi/FIClaimsStatusSummary.tsx` | 35 | `claims` | Wrap in useMemo |
| `src/components/fi/SendClaimFormDialog.tsx` | 86 | `branches` | Wrap in useMemo |
| `src/components/inbox/ConversationDetail/MessageComposer.tsx` | 137 | `teamMembers` | Wrap in useMemo |
| `src/components/inbox/QuickActions/SendTestDriveLinkDialog.tsx` | 115 | `vehicles` | Wrap in useMemo |
| `src/pages/Activities.tsx` | 127 | `activities` | Wrap in useMemo |
| `src/pages/DealDetail.tsx` | 118 | `activities`, `stages` | Wrap both in useMemo |
| `src/pages/Inbox.tsx` | 162 | `conversations` | Wrap in useMemo |
| `src/pages/trade-ins/TradeIns.tsx` | 129 | `tradeIns` | Wrap in useMemo |

### Example Fix

**File:** `src/components/contacts/ContactCombobox.tsx`

```typescript
// BEFORE
const contacts = contactsData?.data || []

const filteredContacts = useMemo(() => {
  let filtered = contacts
  // ... filtering logic
  return filtered
}, [contacts, companyId, search])

// AFTER
const contacts = useMemo(
  () => contactsData?.data || [],
  [contactsData?.data]
)

const filteredContacts = useMemo(() => {
  let filtered = contacts
  // ... filtering logic
  return filtered
}, [contacts, companyId, search])
```

---

## Phase 5: API Response Types

Create proper TypeScript interfaces for API responses instead of using `any`.

### 5.1 useInbox.ts Optimistic Updates

**File:** `src/hooks/api/useInbox.ts`
**Lines:** 355, 744, 871, 897

```typescript
// BEFORE
queryClient.setQueriesData(
  { queryKey: inboxKeys.conversations() },
  (old: any) => {
    if (!old) return old
    // ...
  }
)

// AFTER - Define the expected types
interface ConversationListResponse {
  conversations: Conversation[]
  pagination?: {
    page: number
    limit: number
    total: number
  }
}

type ConversationQueryData = ConversationListResponse | Conversation[] | undefined

queryClient.setQueriesData<ConversationQueryData>(
  { queryKey: inboxKeys.conversations() },
  (old) => {
    if (!old) return old

    if (Array.isArray(old)) {
      return old.filter((c) => c.id !== conversationId)
    }

    if ('conversations' in old) {
      return {
        ...old,
        conversations: old.conversations.filter((c) => c.id !== conversationId),
      }
    }

    return old
  }
)
```

### 5.2 useMarketingHub.ts Agent Response

**File:** `src/hooks/api/useMarketingHub.ts`
**Line:** 134

```typescript
// BEFORE
return response.data.data?.agents || (response.data as any).agents || []

// AFTER - Define proper response type
interface AgentListResponse {
  success: boolean
  data?: {
    agents: MarketingAgent[]
  }
  agents?: MarketingAgent[]  // Alternative response shape
}

const response = await api.get<AgentListResponse>('/marketing-hub/agents')
return response.data.data?.agents || response.data.agents || []
```

### 5.3 useTeamChannels.ts Mutation Context

**File:** `src/hooks/api/useTeamChannels.ts`
**Lines:** 389, 431

```typescript
// BEFORE
onError: (err, { channelId }, context: any) => {
  if (context?.previousMessages) {
    queryClient.setQueryData(teamChannelKeys.messages(channelId), context.previousMessages)
  }
}

// AFTER - Define context type
interface EditMessageContext {
  previousMessages?: TeamChannelMessage[]
}

onError: (err, { channelId }, context: EditMessageContext | undefined) => {
  if (context?.previousMessages) {
    queryClient.setQueryData(teamChannelKeys.messages(channelId), context.previousMessages)
  }
}
```

### 5.4 useTradeIns.ts Response Types

**File:** `src/hooks/api/useTradeIns.ts`
**Lines:** 147, 194

```typescript
// BEFORE
const response = await api.post<{ success: boolean; data: any }>(...)

// AFTER - Define specific response types
interface AppraisalSubmitResponse {
  success: boolean
  data: {
    tradeIn: TradeIn
    appraisal: Appraisal
  }
}

const response = await api.post<AppraisalSubmitResponse>(...)
```

### 5.5 api.ts Error Extension

**File:** `src/lib/api.ts`
**Line:** 110

```typescript
// BEFORE
;(enhancedError as any).correlationId = correlationId

// AFTER - Create extended error type
interface EnhancedAxiosError extends AxiosError {
  correlationId?: string
}

const enhancedError = enhanceAxiosError(error) as EnhancedAxiosError
enhancedError.correlationId = correlationId
```

---

## Phase 6: Intentional Suppressions

These warnings are intentional patterns that should be suppressed with comments.

### 6.1 Empty Object Types (20 instances)

Add file-level or inline suppressions:

**For UI components** (`src/components/ui/input.tsx`, `skeleton.tsx`, `textarea.tsx`):

```typescript
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Semantic type for HTML attribute extension
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}
```

**For type files** (`src/types/api.ts`, `brand.ts`, `fi.ts`, `part.ts`, `vehicle.ts`):

Add to top of file:
```typescript
/* eslint-disable @typescript-eslint/no-empty-object-type -- Semantic Partial<T> aliases for Update operations */
```

Or inline for each:
```typescript
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface UpdateContactData extends Partial<CreateContactData> {}
```

### 6.2 React Refresh Co-location (13 instances)

These files intentionally export components with their tightly-coupled helpers.

**Files to add suppression comment:**

```typescript
/* eslint-disable react-refresh/only-export-components -- Intentional co-location of component with specific helpers */
```

| File | Reason |
|------|--------|
| `src/components/email-templates/EmailRichTextEditor.tsx` | Component + `emailHtmlToPlainText` helper |
| `src/components/inbox/Composer/RichTextEditor.tsx` | Component + `htmlToPlainText` helper |
| `src/components/inbox/shared/IntentBadge.tsx` | Component + intent priority helpers |
| `src/components/quotes/PriceBreakdownPopover.tsx` | Component + calculation validators |
| `src/components/ui/badge.tsx` | Component + CVA variants |
| `src/components/ui/button.tsx` | Component + CVA variants |
| `src/components/ui/form.tsx` | Form system components + hook |
| `src/contexts/BranchContext.tsx` | Provider + consumer hook |
| `src/components/fi/FIClaimDocuments.tsx` | Component + image dimension helper |
| `src/components/inbox/Composer/useAttachments.ts` | Hook + error formatter |
| `src/components/integrations/IntegrationCard.tsx` | Component + icon resolver |

**For test utilities** (`tests/utils/render.tsx`):
```typescript
/* eslint-disable react-refresh/only-export-components -- Test utilities don't need fast refresh */
```

### 6.3 Recharts Library Limitation (7 instances)

**Files:**
- `src/components/dashboard/InventoryChart.tsx`
- `src/components/dashboard/SalesChart.tsx`
- `src/components/dashboard/StageDistributionChart.tsx`

Add inline suppression:
```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Recharts doesn't export tooltip/legend prop types
const CustomTooltip = ({ active, payload, label }: any) => {
```

### 6.4 Test File Mocks (19 instances)

**Files:**
- `tests/components/trade-in/ContactSourceSelector.test.tsx`
- `tests/pages/Branches.test.tsx`
- `tests/unit/store/auth.test.ts`

Add file-level suppression:
```typescript
/* eslint-disable @typescript-eslint/no-explicit-any -- Test mocks use partial implementations */
```

### 6.5 Other Intentional `any` Types

| File | Line | Reason | Suppression |
|------|------|--------|-------------|
| `src/components/inbox/ContactPanel/ContactPanel.tsx` | 155 | Simplified contact type from conversation | Add comment explaining cast |
| `src/components/inbox/ContactPanel/CopilotPanel.tsx` | 39 | Dynamic action params from AI | Suppress with explanation |
| `src/components/integrations/IntegrationCard.tsx` | 20 | Lucide icon dynamic lookup | Suppress with explanation |
| `src/components/inbox/ConversationActivityEvent.tsx` | 219, 227 | Timeline type system workaround | Suppress with explanation |
| `src/components/filters/*` | Multiple | Generic filter value handling | Create union type or suppress |

---

## Verification

After completing all fixes, run:

```bash
cd /Users/joecronje/zorah_crm/frontend
npm run lint 2>&1 | tail -5
```

**Expected result:** `0 errors, 0 warnings` (or close to it)

### Breakdown of Expected Reduction

| Phase | Warnings Fixed |
|-------|----------------|
| Phase 1: Trivial | 2 |
| Phase 2: Bug Fixes | 6 |
| Phase 3: Catch Blocks | 12 |
| Phase 4: Hook Structure | 14 |
| Phase 5: API Types | 8 |
| Phase 6: Suppressions | ~126 |
| **Total** | **168** |

---

## Notes for Implementation

1. **Run tests after each phase** to ensure no regressions:
   ```bash
   npm run test
   ```

2. **Type check after Phase 3-5** to ensure new types are correct:
   ```bash
   npm run typecheck
   ```

3. **Commit after each phase** with descriptive message:
   ```
   fix(lint): fix no-useless-escape in StreamingText regex
   fix(hooks): add missing dependencies to prevent stale closures
   fix(types): replace catch(error: any) with proper type guards
   refactor(hooks): stabilize array extractions with useMemo
   fix(types): create proper API response interfaces
   chore(lint): suppress intentional lint warnings with documentation
   ```

4. **Update CLAUDE.md** after completion to document any new patterns.

---

*Document created: February 2026*
*Last updated: February 14, 2026*
