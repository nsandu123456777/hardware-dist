# Dashboard Redesign Implementation Plan

**Created:** January 13, 2026
**Implemented:** January 13, 2026
**Status:** Complete (Phase 7 Revision Applied)
**Philosophy:** Urgency-focused, Notion-inspired, Calm UX

---

## Executive Summary

This plan redesigns the Zorah CRM dashboard from a static metrics display into a **daily action hub** that surfaces urgent items across all modules. Inspired by Notion's Home page philosophy, the new dashboard aggregates actionable items by urgency tier rather than by module.

### Design Principles

| Principle | Application |
|-----------|-------------|
| **Urgency over inventory** | Show what needs attention, not total counts |
| **Aggregation** | Unified Action Queue pulls from tasks, inbox, quotes, deals, bookings |
| **Time-boxing** | "Overdue", "Today", "This Week" creates natural priority |
| **Calm urgency** | Color-coded but not anxiety-inducing (no red flashing, no aggressive numbers) |
| **Context continuity** | Recently Visited helps resume work quickly |
| **Progressive disclosure** | Collapsible sections, hide empty tiers |

### Key UX Philosophy: Calm Urgency

Following the UI Modernization philosophy (Inter font, softer colors, reduced visual weight), the dashboard must:
- Use **subtle color indicators** (muted red/amber backgrounds, not bright badges)
- Avoid **aggressive counters** (no "10 OVERDUE!" in red)
- Present urgency as **helpful guidance**, not stress
- Empty states should prompt "What's next?" not celebrate emptiness

---

## QC Audit Response

This section addresses findings from the QC audit conducted on the initial plan.

### Critical Issues Resolved

| Issue | Resolution |
|-------|------------|
| **Missing dataAccess.ts integration** | All queries MUST use `buildAccessFilter(request)` from `utils/dataAccess.ts`. Added to Phase 1 implementation. |
| **tenantId validation** | Every query explicitly includes `tenantId` via `buildAccessFilter()` which always includes `{ tenantId }`. |
| **Unbounded queries** | All queries have explicit `take` limits: tasks (20), inbox (15), quotes (10), deals (10), bookings (10). |
| **Stalled deals data source** | ✅ Verified: `Deal.stageEnteredAt` exists in schema (prisma/schema.prisma:314). |
| **Error boundary** | Dashboard wrapped in `PageErrorBoundary` with retry button and fallback to v1. |
| **Timezone handling** | Use `Africa/Johannesburg` as default, accept user timezone from profile settings. |

### Business Rules Clarified

| Rule | Decision |
|------|----------|
| **Quote "Overdue"** | `status = 'sent' AND sentAt < (now - 5 days)`. Not configurable in v1; can add tenant setting later. |
| **Data access levels** | Dashboard respects user role: Owner/Admin see all, User sees own. Manager = all (until workspaces implemented). |
| **Recently Visited** | Client-side localStorage is acceptable for v1. Backend sync deferred to v2. |

### Implementation Constraints Added

1. **Query limits (MANDATORY)**:
   - Tasks: `take: 20`
   - Inbox conversations: `take: 15`
   - Quotes: `take: 10`
   - Deals closing soon: `take: 10`
   - Bookings: `take: 10`

2. **Data access (MANDATORY)**:
   ```typescript
   // Use buildAccessFilter for EVERY query
   import { buildAccessFilter } from '../../utils/dataAccess.js'

   // Example:
   const tasks = await prisma.activity.findMany({
     where: {
       ...buildAccessFilter(request, 'ownerId'),
       type: 'task',
       completedAt: null,
       dueDate: { lt: today },
     },
     take: 20,
   })
   ```

3. **Timezone handling (MANDATORY)**:
   ```typescript
   import { zonedTimeToUtc, utcToZonedTime } from 'date-fns-tz'

   // Get user's timezone (default to Africa/Johannesburg)
   const timezone = request.user?.settings?.timezone || 'Africa/Johannesburg'
   const now = utcToZonedTime(new Date(), timezone)
   const today = startOfDay(now)
   ```

4. **Error handling (MANDATORY)**:
   ```typescript
   // Frontend: Wrap in ErrorBoundary
   <PageErrorBoundary
     fallback={<DashboardErrorFallback onRetry={() => refetch()} />}
   >
     <Dashboard />
   </PageErrorBoundary>
   ```

### Testing Additions (from QC)

Add to testing checklist:
- [ ] Data access: Owner sees own items only (test with User role)
- [ ] Data access: Admin sees all items (test with Admin role)
- [ ] Performance: API responds < 300ms with 100+ items across all types
- [ ] Multi-tenant: No data leakage (test with 2+ tenants)
- [ ] Timezone: "Today" correct for Africa/Johannesburg
- [ ] Error recovery: Dashboard shows retry button on API failure

### Deferred to Post-v1

- Configurable quote overdue threshold per tenant
- Backend-synced recently visited
- Manager sees team data (requires workspaces implementation)
- WebSocket for real-time inbox updates
- Keyboard navigation (j/k/Enter)

---

## Current State Analysis

### What Exists (`Dashboard.tsx` - 642 lines)

```
Current Layout:
┌─────────────────────────────────────────────────────────────────┐
│ Stats: Contacts | Companies | Active Deals | Pipeline Value     │
├─────────────────────────────────────────────────────────────────┤
│ Upcoming Tasks  │  Hot Deals    │  Recent Activity              │
├─────────────────────────────────────────────────────────────────┤
│ AI Agents (placeholder)  │  Pipeline Overview                   │
├─────────────────────────────────────────────────────────────────┤
│ Quick Actions: Compose | Log Call | Create Deal | Automation    │
└─────────────────────────────────────────────────────────────────┘
```

### Problems Identified

1. **Static vanity metrics** - Total contacts/companies don't inform daily action
2. **Redundant Quick Actions** - Already available via "+ New" button and command palette
3. **No urgency signals** - Nothing about overdue items, pending responses
4. **Module silos** - Tasks, deals, quotes shown separately, not by priority
5. **AI Agents placeholder** - Adds noise, not functional
6. **Pipeline overview as primary** - Useful for weekly review, not daily action

### Backend Dashboard Service (`dashboard.service.ts`)

Currently fetches:
- Counts: contacts, companies, activeDeals, pipelineValue
- Tasks: Top 10 incomplete, sorted by due date
- Deals: Top 4 by value (active only)
- Activities: Last 5 (all types)
- Pipeline: Stages with counts

**Gaps for new design:**
- No overdue task detection
- No inbox/conversation data
- No quote status tracking
- No booking/schedule data
- No "recently visited" tracking
- No deals closing soon filter

---

## Target Design

### New Layout (Single Column)

```
┌─────────────────────────────────────────────────────────────────┐
│  Good morning, Joe                                               │
│  3 overdue · 4 need attention today · 2 meetings                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  OVERDUE                                                    ▼   │
├─────────────────────────────────────────────────────────────────┤
│  ○ Call John re: proposal                          2 days late  │
│    Task · John Smith · Acme Corp                                │
│                                                                  │
│  ○ Quote Q-2024-042 awaiting response              5 days sent  │
│    Quote · R45,000 · TechStart                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  TODAY                                                      ▼   │
├─────────────────────────────────────────────────────────────────┤
│  ○ New inquiry from Sarah Chen                          2h ago  │
│    Inbox · WhatsApp · Unread                                    │
│                                                                  │
│  ○ Reply: Pricing question                              5h ago  │
│    Inbox · Email · Unread                                       │
│                                                                  │
│  ○ Follow up on Acme proposal                         Due today │
│    Task · High priority · Acme Corp                             │
│                                                                  │
│  ○ Discovery call with Sarah Chen                   10:00 today │
│    Booking · 30 min · Zoom                          [Join →]    │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  THIS WEEK                                                  ▼   │
├─────────────────────────────────────────────────────────────────┤
│  ○ TechStart deal closing                                Friday │
│    Deal · R125,000 · Negotiation stage                          │
│                                                                  │
│  ○ Prep demo materials                                 Tomorrow │
│    Task · Medium priority                                       │
│                                                                  │
│  ○ Demo for TechCo                              Tomorrow 14:30  │
│    Booking · 45 min · Zoom                                      │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  RECENTLY VISITED                                               │
├─────────────────────────────────────────────────────────────────┤
│  ○ John Smith    ○ Acme Corp    ○ TechStart    ○ Q-2024-042    │
│  ○ Sarah Chen    ○ Demo deck    ○ Pipeline     ○ TechCo        │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  PIPELINE PULSE                                         [Hide]  │
├─────────────────────────────────────────────────────────────────┤
│  R450k closing this month    │    2 deals stalled 7+ days       │
│  ████████░░░░░░ 65% to goal  │    12 active deals               │
└─────────────────────────────────────────────────────────────────┘
```

### Action Item Types

| Type | Source | Urgency Criteria |
|------|--------|------------------|
| **Task** | Activity (type='task') | Overdue: `dueDate < now && !completedAt` |
| | | Today: `dueDate = today` |
| | | This Week: `dueDate within 7 days` |
| **Inbox** | Conversation | Today: `unreadCount > 0 && status = 'open'` |
| **Quote** | Quote | Overdue: `status='sent' && sentAt > 5 days ago` |
| | | This Week: `status='sent' && sentAt ≤ 5 days ago` |
| **Deal** | Deal | This Week: `expectedCloseDate within 7 days` |
| **Booking** | Booking | Today: `startTime = today && status ∈ ['pending', 'confirmed']` |
| | | This Week: `startTime within 7 days` |

### Empty State Behavior

**When OVERDUE is empty:** Section doesn't render (no "Overdue: None!")

**When TODAY is empty but THIS WEEK has items:** Show THIS WEEK at top

**When ALL tiers empty:**
```
┌─────────────────────────────────────────────────────────────────┐
│  COMING UP                                                      │
├─────────────────────────────────────────────────────────────────┤
│  Nothing urgent this week.                                      │
│                                                                  │
│  Review your pipeline →    Check older quotes →                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Implementation Plan

### Phase 1: Backend - New Dashboard Endpoint

**Files to modify:**
- `backend/src/modules/dashboard/dashboard.service.ts`
- `backend/src/modules/dashboard/dashboard.schema.ts`
- `backend/src/modules/dashboard/dashboard.controller.ts`
- `backend/src/modules/dashboard/dashboard.routes.ts`

#### Step 1.1: Define New Response Schema

```typescript
// dashboard.schema.ts - NEW types

export const actionItemTypeSchema = z.enum([
  'task', 'inbox', 'quote', 'deal', 'booking'
])

export const urgencyTierSchema = z.enum([
  'overdue', 'today', 'this_week'
])

export const actionItemSchema = z.object({
  id: z.string(),
  type: actionItemTypeSchema,
  title: z.string(),
  subtitle: z.string().nullable(),
  urgencyTier: urgencyTierSchema,
  urgencyLabel: z.string(), // "2 days overdue", "Due today", "Tomorrow"
  timestamp: z.string(), // ISO date for sorting
  metadata: z.object({
    // Type-specific fields
    priority: z.enum(['low', 'medium', 'high', 'urgent']).nullable().optional(),
    channel: z.string().nullable().optional(), // inbox: whatsapp, email, etc.
    value: z.number().nullable().optional(), // deal/quote value
    stage: z.string().nullable().optional(), // deal stage
    duration: z.number().nullable().optional(), // booking duration in minutes
    meetingLink: z.string().nullable().optional(), // booking zoom/meet link
    quoteNumber: z.string().nullable().optional(),
    contactName: z.string().nullable().optional(),
    companyName: z.string().nullable().optional(),
  }),
  // Navigation
  href: z.string(), // e.g., "/activities/123", "/inbox/456", "/quotes/789"
})

export const dashboardSummarySchema = z.object({
  overdueCount: z.number(),
  todayCount: z.number(),
  meetingsToday: z.number(),
})

export const recentlyVisitedItemSchema = z.object({
  id: z.string(),
  type: z.enum(['contact', 'company', 'deal', 'quote', 'conversation']),
  title: z.string(),
  href: z.string(),
  visitedAt: z.string(),
})

export const pipelinePulseSchema = z.object({
  closingThisMonth: z.number(),
  monthlyGoal: z.number().nullable(),
  goalProgress: z.number().nullable(), // percentage
  stalledDeals: z.number(), // deals in same stage 7+ days
  activeDeals: z.number(),
})

export const dashboardV2ResponseSchema = z.object({
  greeting: z.object({
    name: z.string(),
    timeOfDay: z.enum(['morning', 'afternoon', 'evening']),
  }),
  summary: dashboardSummarySchema,
  actionItems: z.array(actionItemSchema),
  recentlyVisited: z.array(recentlyVisitedItemSchema),
  pipelinePulse: pipelinePulseSchema.nullable(),
})
```

#### Step 1.2: Implement Action Queue Service

```typescript
// dashboard.service.ts - NEW methods
// IMPORTANT: Follow QC audit requirements - dataAccess, limits, timezone

import { startOfDay, endOfDay, addDays, subDays } from 'date-fns'
import { utcToZonedTime } from 'date-fns-tz'
import { buildAccessFilter } from '../../utils/dataAccess.js'

async getDashboardV2(request: FastifyRequest): Promise<DashboardV2Response> {
  const userId = request.userId!

  // TIMEZONE HANDLING (QC Requirement)
  const userSettings = request.user?.settings as Record<string, unknown> | null
  const timezone = (userSettings?.timezone as string) || 'Africa/Johannesburg'
  const now = utcToZonedTime(new Date(), timezone)
  const today = startOfDay(now)
  const tomorrow = addDays(today, 1)
  const endOfWeek = addDays(today, 7)
  const fiveDaysAgo = subDays(now, 5)
  const sevenDaysAgo = subDays(now, 7)

  // DATA ACCESS FILTER (QC Requirement)
  // buildAccessFilter includes tenantId automatically
  const taskFilter = buildAccessFilter(request, 'ownerId')
  const dealFilter = buildAccessFilter(request, 'ownerId')
  const quoteFilter = buildAccessFilter(request, 'ownerId')
  const bookingFilter = buildAccessFilter(request, 'userId')

  // Parallel fetch all data sources with EXPLICIT LIMITS (QC Requirement)
  const [
    overdueTasks,
    todayTasks,
    weekTasks,
    unreadConversations,
    pendingQuotes,
    dealsClosingSoon,
    todayBookings,
    weekBookings,
    pipelinePulse,
    user,
  ] = await Promise.all([
    // OVERDUE TASKS: dueDate < today, not completed (limit: 20)
    prisma.activity.findMany({
      where: {
        ...taskFilter,
        type: 'task',
        completedAt: null,
        deletedAt: null,
        dueDate: { lt: today },
      },
      select: { /* task fields */ },
      orderBy: { dueDate: 'asc' },
      take: 20,
    }),

    // TODAY TASKS: dueDate = today (limit: 20)
    prisma.activity.findMany({
      where: {
        ...taskFilter,
        type: 'task',
        completedAt: null,
        deletedAt: null,
        dueDate: { gte: today, lt: tomorrow },
      },
      take: 20,
    }),

    // WEEK TASKS: dueDate > today AND <= 7 days (limit: 20)
    prisma.activity.findMany({
      where: {
        ...taskFilter,
        type: 'task',
        completedAt: null,
        deletedAt: null,
        dueDate: { gte: tomorrow, lte: endOfWeek },
      },
      take: 20,
    }),

    // UNREAD CONVERSATIONS (limit: 15)
    prisma.conversation.findMany({
      where: {
        tenantId: request.tenant!.id, // Inbox is tenant-wide
        status: 'open',
        unreadCount: { gt: 0 },
        deletedAt: null,
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 15,
    }),

    // PENDING QUOTES: status='sent', check if overdue (limit: 10)
    prisma.quote.findMany({
      where: {
        ...quoteFilter,
        status: 'sent',
        deletedAt: null,
      },
      orderBy: { sentAt: 'asc' },
      take: 10,
    }),

    // DEALS CLOSING SOON: expectedCloseDate within 7 days (limit: 10)
    prisma.deal.findMany({
      where: {
        ...dealFilter,
        isWon: false,
        isLost: false,
        deletedAt: null,
        expectedCloseDate: { gte: today, lte: endOfWeek },
      },
      orderBy: { expectedCloseDate: 'asc' },
      take: 10,
    }),

    // TODAY BOOKINGS (limit: 10)
    prisma.booking.findMany({
      where: {
        ...bookingFilter,
        startTime: { gte: today, lt: tomorrow },
        status: { in: ['pending', 'confirmed'] },
      },
      take: 10,
    }),

    // WEEK BOOKINGS (limit: 10)
    prisma.booking.findMany({
      where: {
        ...bookingFilter,
        startTime: { gte: tomorrow, lte: endOfWeek },
        status: { in: ['pending', 'confirmed'] },
      },
      take: 10,
    }),

    // PIPELINE PULSE with stalled deals (uses stageEnteredAt)
    this.getPipelinePulse(request, sevenDaysAgo),

    // USER for greeting
    prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true },
    }),
  ])

  // Build action items with urgency tiers
  // Mark quotes as overdue if sentAt > 5 days ago
  const overdueQuotes = pendingQuotes.filter(q => q.sentAt && q.sentAt < fiveDaysAgo)
  const recentQuotes = pendingQuotes.filter(q => q.sentAt && q.sentAt >= fiveDaysAgo)

  const actionItems: ActionItem[] = [
    ...this.mapTasksToActionItems(overdueTasks, 'overdue'),
    ...this.mapQuotesToActionItems(overdueQuotes, 'overdue'),
    ...this.mapConversationsToActionItems(unreadConversations, 'today'),
    ...this.mapTasksToActionItems(todayTasks, 'today'),
    ...this.mapBookingsToActionItems(todayBookings, 'today'),
    ...this.mapTasksToActionItems(weekTasks, 'this_week'),
    ...this.mapQuotesToActionItems(recentQuotes, 'this_week'),
    ...this.mapDealsToActionItems(dealsClosingSoon, 'this_week'),
    ...this.mapBookingsToActionItems(weekBookings, 'this_week'),
  ]

  // Sort by urgency tier, then by timestamp
  actionItems.sort((a, b) => {
    const tierOrder = { overdue: 0, today: 1, this_week: 2 }
    if (tierOrder[a.urgencyTier] !== tierOrder[b.urgencyTier]) {
      return tierOrder[a.urgencyTier] - tierOrder[b.urgencyTier]
    }
    return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  })

  return {
    greeting: {
      name: user?.firstName || 'there',
      timeOfDay: this.getTimeOfDay(now),
    },
    summary: {
      overdueCount: actionItems.filter(i => i.urgencyTier === 'overdue').length,
      todayCount: actionItems.filter(i => i.urgencyTier === 'today').length,
      meetingsToday: todayBookings.length,
    },
    actionItems,
    recentlyVisited: [], // Client-side only in v1
    pipelinePulse,
  }
}

// STALLED DEALS: Uses stageEnteredAt field (verified in schema)
private async getPipelinePulse(
  request: FastifyRequest,
  sevenDaysAgo: Date
): Promise<PipelinePulse | null> {
  const dealFilter = buildAccessFilter(request, 'ownerId')
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const endOfMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)

  const [closingThisMonth, stalledDeals, activeDeals] = await Promise.all([
    prisma.deal.aggregate({
      where: {
        ...dealFilter,
        deletedAt: null,
        isWon: false,
        isLost: false,
        expectedCloseDate: { gte: startOfMonth, lte: endOfMonth },
      },
      _sum: { value: true },
    }),

    // STALLED: in same stage for 7+ days
    prisma.deal.count({
      where: {
        ...dealFilter,
        deletedAt: null,
        isWon: false,
        isLost: false,
        stageEnteredAt: { lt: sevenDaysAgo }, // Uses verified schema field
      },
    }),

    prisma.deal.count({
      where: {
        ...dealFilter,
        deletedAt: null,
        isWon: false,
        isLost: false,
      },
    }),
  ])

  return {
    closingThisMonth: Number(closingThisMonth._sum.value) || 0,
    monthlyGoal: null, // Future: from tenant settings
    goalProgress: null,
    stalledDeals,
    activeDeals,
  }
}

private getTimeOfDay(date: Date): 'morning' | 'afternoon' | 'evening' {
  const hour = date.getHours()
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}
```

#### Step 1.3: Recently Visited Tracking

**Option A: Client-side localStorage** (simpler, no backend changes)
- Store in localStorage: `{ items: [{ type, id, title, href, visitedAt }], maxItems: 10 }`
- Update on navigation to detail pages
- Pros: No backend, instant, works offline
- Cons: Not synced across devices

**Option B: Backend tracking** (more complex, but synced)
- New table: `recent_visits (userId, tenantId, entityType, entityId, visitedAt)`
- Update via API call on detail page load
- Cons: Extra API calls, more complexity

**Recommendation:** Option A (client-side) for v1. Can add backend sync later.

#### Step 1.4: New Route Registration

```typescript
// dashboard.routes.ts
fastify.get('/v2', {
  schema: {
    response: { 200: dashboardV2ResponseSchema }
  },
  handler: controller.getDashboardV2.bind(controller)
})
```

### Phase 2: Frontend - Types and Hooks

**Files to create/modify:**
- `frontend/src/types/api.ts` - Add new types
- `frontend/src/hooks/api/useDashboard.ts` - Add v2 hook
- `frontend/src/hooks/useRecentlyVisited.ts` - New hook for localStorage

#### Step 2.1: Add Types

```typescript
// types/api.ts - Add to existing file

export type ActionItemType = 'task' | 'inbox' | 'quote' | 'deal' | 'booking'
export type UrgencyTier = 'overdue' | 'today' | 'this_week'

export interface ActionItem {
  id: string
  type: ActionItemType
  title: string
  subtitle: string | null
  urgencyTier: UrgencyTier
  urgencyLabel: string
  timestamp: string
  metadata: {
    priority?: Priority | null
    channel?: string | null
    value?: number | null
    stage?: string | null
    duration?: number | null
    meetingLink?: string | null
    quoteNumber?: string | null
    contactName?: string | null
    companyName?: string | null
  }
  href: string
}

export interface DashboardV2Summary {
  overdueCount: number
  todayCount: number
  meetingsToday: number
}

export interface RecentlyVisitedItem {
  id: string
  type: 'contact' | 'company' | 'deal' | 'quote' | 'conversation'
  title: string
  href: string
  visitedAt: string
}

export interface PipelinePulse {
  closingThisMonth: number
  monthlyGoal: number | null
  goalProgress: number | null
  stalledDeals: number
  activeDeals: number
}

export interface DashboardV2Data {
  greeting: {
    name: string
    timeOfDay: 'morning' | 'afternoon' | 'evening'
  }
  summary: DashboardV2Summary
  actionItems: ActionItem[]
  recentlyVisited: RecentlyVisitedItem[]
  pipelinePulse: PipelinePulse | null
}
```

#### Step 2.2: Dashboard V2 Hook

```typescript
// hooks/api/useDashboard.ts - Add to existing file

export const dashboardKeys = {
  all: ['dashboard'] as const,
  data: () => [...dashboardKeys.all, 'data'] as const,
  v2: () => [...dashboardKeys.all, 'v2'] as const,
}

export function useDashboardV2() {
  return useQuery({
    queryKey: dashboardKeys.v2(),
    queryFn: async () => {
      const response = await api.get<ApiResponse<{ dashboard: DashboardV2Data }>>('/dashboard/v2')
      return response.data.data.dashboard
    },
    staleTime: 1000 * 60 * 2, // 2 minutes - dashboard should feel fresh
    refetchInterval: 1000 * 60 * 5, // Refetch every 5 minutes
  })
}
```

#### Step 2.3: Recently Visited Hook (Client-side)

```typescript
// hooks/useRecentlyVisited.ts - NEW FILE

const STORAGE_KEY = 'zorah_recently_visited'
const MAX_ITEMS = 10

interface RecentItem {
  id: string
  type: 'contact' | 'company' | 'deal' | 'quote' | 'conversation'
  title: string
  href: string
  visitedAt: string
}

export function useRecentlyVisited() {
  const [items, setItems] = useState<RecentItem[]>([])

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      try {
        setItems(JSON.parse(stored))
      } catch {
        localStorage.removeItem(STORAGE_KEY)
      }
    }
  }, [])

  const addVisit = useCallback((item: Omit<RecentItem, 'visitedAt'>) => {
    setItems(prev => {
      // Remove existing entry for same item
      const filtered = prev.filter(i => !(i.type === item.type && i.id === item.id))

      // Add to front
      const updated = [
        { ...item, visitedAt: new Date().toISOString() },
        ...filtered,
      ].slice(0, MAX_ITEMS)

      // Persist
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))

      return updated
    })
  }, [])

  const clearHistory = useCallback(() => {
    setItems([])
    localStorage.removeItem(STORAGE_KEY)
  }, [])

  return { items, addVisit, clearHistory }
}
```

### Phase 3: Frontend - Components

**Files to create:**
- `frontend/src/components/dashboard/ActionQueue.tsx`
- `frontend/src/components/dashboard/ActionItem.tsx`
- `frontend/src/components/dashboard/UrgencyTierSection.tsx`
- `frontend/src/components/dashboard/RecentlyVisited.tsx`
- `frontend/src/components/dashboard/PipelinePulse.tsx`
- `frontend/src/components/dashboard/DashboardGreeting.tsx`
- `frontend/src/components/dashboard/DashboardSkeleton.tsx`
- `frontend/src/components/dashboard/index.ts` (barrel export)

**Files to modify:**
- `frontend/src/pages/Dashboard.tsx` (complete rewrite)

#### Step 3.1: Component Structure

```
components/dashboard/
├── index.ts                  # Barrel exports
├── ActionQueue.tsx           # Container for all urgency tiers
├── ActionItem.tsx            # Individual action item row
├── UrgencyTierSection.tsx    # Collapsible section (OVERDUE, TODAY, etc.)
├── RecentlyVisited.tsx       # Horizontal scroll of recent items
├── PipelinePulse.tsx         # Collapsible pipeline summary
├── DashboardGreeting.tsx     # "Good morning, Joe" + summary
└── DashboardSkeleton.tsx     # Loading skeleton for entire dashboard
```

#### Step 3.2: ActionItem Component Design

```tsx
// ActionItem.tsx

interface ActionItemProps {
  item: ActionItem
  onComplete?: (id: string) => void // For tasks
}

export function ActionItem({ item, onComplete }: ActionItemProps) {
  const navigate = useNavigate()

  // Icon based on type
  const Icon = {
    task: CheckSquare,
    inbox: MessageSquare,
    quote: FileText,
    deal: TrendingUp,
    booking: Calendar,
  }[item.type]

  // Subtle urgency background (not aggressive)
  const urgencyBg = {
    overdue: 'bg-destructive/5 hover:bg-destructive/10',
    today: 'bg-amber-500/5 hover:bg-amber-500/10',
    this_week: 'hover:bg-muted/50',
  }[item.urgencyTier]

  return (
    <div
      className={cn(
        'group flex items-start gap-3 rounded-lg p-3 transition-colors cursor-pointer',
        urgencyBg
      )}
      onClick={() => navigate(item.href)}
    >
      {/* Completion checkbox for tasks */}
      {item.type === 'task' && onComplete && (
        <button
          onClick={(e) => { e.stopPropagation(); onComplete(item.id) }}
          className="mt-0.5 rounded-full p-1 hover:bg-primary/10"
        >
          <Circle className="h-4 w-4 text-muted-foreground" />
        </button>
      )}

      {/* Icon */}
      {item.type !== 'task' && (
        <div className="mt-0.5 rounded-full bg-muted p-1.5">
          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{item.title}</p>
        <p className="text-xs text-muted-foreground truncate">
          {item.subtitle}
        </p>
      </div>

      {/* Urgency label */}
      <span className={cn(
        'text-xs whitespace-nowrap',
        item.urgencyTier === 'overdue' && 'text-destructive',
        item.urgencyTier === 'today' && 'text-amber-600 dark:text-amber-500',
        item.urgencyTier === 'this_week' && 'text-muted-foreground',
      )}>
        {item.urgencyLabel}
      </span>

      {/* Meeting join button for bookings */}
      {item.type === 'booking' && item.metadata.meetingLink && (
        <Button
          size="sm"
          variant="outline"
          className="opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => {
            e.stopPropagation()
            window.open(item.metadata.meetingLink!, '_blank')
          }}
        >
          Join
        </Button>
      )}
    </div>
  )
}
```

#### Step 3.3: UrgencyTierSection Component

```tsx
// UrgencyTierSection.tsx

interface UrgencyTierSectionProps {
  tier: UrgencyTier
  items: ActionItem[]
  defaultExpanded?: boolean
}

const tierConfig = {
  overdue: {
    label: 'Overdue',
    icon: AlertCircle,
    headerClass: 'text-destructive',
  },
  today: {
    label: 'Today',
    icon: Clock,
    headerClass: 'text-foreground',
  },
  this_week: {
    label: 'This Week',
    icon: CalendarDays,
    headerClass: 'text-muted-foreground',
  },
}

export function UrgencyTierSection({
  tier,
  items,
  defaultExpanded = true
}: UrgencyTierSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const config = tierConfig[tier]
  const Icon = config.icon

  if (items.length === 0) return null

  return (
    <div className="rounded-lg border bg-card">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between p-4 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Icon className={cn('h-4 w-4', config.headerClass)} />
          <span className={cn('font-medium text-sm', config.headerClass)}>
            {config.label}
          </span>
          <span className="text-xs text-muted-foreground">
            ({items.length})
          </span>
        </div>
        <ChevronDown className={cn(
          'h-4 w-4 text-muted-foreground transition-transform',
          isExpanded && 'rotate-180'
        )} />
      </button>

      {/* Items */}
      {isExpanded && (
        <div className="border-t px-2 py-2 space-y-1">
          {items.map((item) => (
            <ActionItem key={`${item.type}-${item.id}`} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}
```

#### Step 3.4: DashboardSkeleton Component

```tsx
// DashboardSkeleton.tsx

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Greeting skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>

      {/* Action queue skeleton */}
      {[1, 2].map((section) => (
        <div key={section} className="rounded-lg border bg-card">
          <div className="p-4 border-b">
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="p-4 space-y-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Recently visited skeleton */}
      <div className="rounded-lg border bg-card p-4">
        <Skeleton className="h-4 w-32 mb-4" />
        <div className="flex gap-2 overflow-hidden">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full flex-shrink-0" />
          ))}
        </div>
      </div>
    </div>
  )
}
```

### Phase 4: Frontend - Page Rewrite

**File to modify:** `frontend/src/pages/Dashboard.tsx`

#### Step 4.1: New Dashboard Page Structure

```tsx
// Dashboard.tsx - COMPLETE REWRITE
// IMPORTANT: Includes error boundary per QC audit requirements

import { useDashboardV2 } from '@/hooks/api/useDashboard'
import { useRecentlyVisited } from '@/hooks/useRecentlyVisited'
import { PageErrorBoundary } from '@/components/ui/page-error-boundary'
import {
  DashboardGreeting,
  ActionQueue,
  RecentlyVisited,
  PipelinePulse,
  DashboardSkeleton,
} from '@/components/dashboard'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

// ERROR FALLBACK COMPONENT (QC Requirement)
function DashboardErrorFallback({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="rounded-full bg-destructive/10 p-4 mb-4">
        <AlertCircle className="h-8 w-8 text-destructive" />
      </div>
      <h3 className="font-medium mb-1">Unable to load dashboard</h3>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">
        We couldn't load your dashboard data. This might be a temporary issue.
      </p>
      <Button variant="outline" onClick={onRetry}>
        <RefreshCw className="h-4 w-4 mr-2" />
        Try again
      </Button>
    </div>
  )
}

export default function Dashboard() {
  const { data, isLoading, error, refetch } = useDashboardV2()
  const { items: recentItems } = useRecentlyVisited()

  if (isLoading) {
    return (
      <PageContainer>
        <DashboardSkeleton />
      </PageContainer>
    )
  }

  // PROPER ERROR HANDLING (QC Requirement)
  if (error || !data) {
    return (
      <PageContainer>
        <DashboardErrorFallback onRetry={() => refetch()} />
      </PageContainer>
    )
  }

  const { greeting, summary, actionItems, pipelinePulse } = data

  // Group items by tier
  const overdueItems = actionItems.filter(i => i.urgencyTier === 'overdue')
  const todayItems = actionItems.filter(i => i.urgencyTier === 'today')
  const weekItems = actionItems.filter(i => i.urgencyTier === 'this_week')

  const hasNoItems = actionItems.length === 0

  return (
    <PageContainer className="max-w-3xl">
      {/* Greeting & Summary */}
      <DashboardGreeting
        name={greeting.name}
        timeOfDay={greeting.timeOfDay}
        summary={summary}
      />

      {/* Action Queue */}
      <div className="mt-6 space-y-4">
        {hasNoItems ? (
          <EmptyState />
        ) : (
          <>
            <UrgencyTierSection tier="overdue" items={overdueItems} />
            <UrgencyTierSection tier="today" items={todayItems} />
            <UrgencyTierSection tier="this_week" items={weekItems} />
          </>
        )}
      </div>

      {/* Recently Visited */}
      {recentItems.length > 0 && (
        <div className="mt-6">
          <RecentlyVisited items={recentItems} />
        </div>
      )}

      {/* Pipeline Pulse (collapsible) */}
      {pipelinePulse && (
        <div className="mt-6">
          <PipelinePulse data={pipelinePulse} />
        </div>
      )}
    </PageContainer>
  )
}

function EmptyState() {
  return (
    <div className="rounded-lg border bg-card p-8 text-center">
      <div className="mx-auto w-fit rounded-full bg-muted p-4 mb-4">
        <CheckCircle className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="font-medium mb-1">Nothing urgent this week</h3>
      <p className="text-sm text-muted-foreground mb-4">
        You're all caught up. Here's what you can do next:
      </p>
      <div className="flex justify-center gap-3">
        <Button variant="outline" asChild>
          <Link to="/deals">Review pipeline</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/quotes">Check quotes</Link>
        </Button>
      </div>
    </div>
  )
}
```

### Phase 5: Integration - Recently Visited Tracking

**Files to modify:** Add `addVisit` calls to detail pages

#### Step 5.1: Create a Custom Hook Wrapper

```tsx
// hooks/useTrackVisit.ts

import { useEffect } from 'react'
import { useRecentlyVisited } from './useRecentlyVisited'

export function useTrackVisit(
  type: 'contact' | 'company' | 'deal' | 'quote' | 'conversation',
  id: string | undefined,
  title: string | undefined,
  href: string
) {
  const { addVisit } = useRecentlyVisited()

  useEffect(() => {
    if (id && title) {
      addVisit({ id, type, title, href })
    }
  }, [id, title, type, href, addVisit])
}
```

#### Step 5.2: Add to Detail Pages

```tsx
// ContactDetail.tsx
useTrackVisit(
  'contact',
  contact?.id,
  contact ? `${contact.firstName} ${contact.lastName}` : undefined,
  `/contacts/${contact?.id}`
)

// DealDetail.tsx
useTrackVisit('deal', deal?.id, deal?.name, `/deals/${deal?.id}`)

// QuoteDetail.tsx
useTrackVisit('quote', quote?.id, quote?.quoteNumber, `/quotes/${quote?.id}`)

// etc.
```

### Phase 6: Cache Invalidation

**Ensure dashboard refreshes when actions occur:**

```typescript
// When completing a task
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: activityKeys.lists() })
  queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() }) // Add this
}

// When sending a quote
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: quoteKeys.lists() })
  queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() }) // Add this
}

// When replying to inbox
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
  queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() }) // Add this
}
```

---

## Files Changed Summary

### Backend (New/Modified)

| File | Action | Purpose |
|------|--------|---------|
| `dashboard.schema.ts` | Modify | Add v2 response schemas |
| `dashboard.service.ts` | Modify | Add `getDashboardV2()` and helper methods |
| `dashboard.controller.ts` | Modify | Add v2 handler |
| `dashboard.routes.ts` | Modify | Register `/v2` route |

### Frontend (New)

| File | Purpose |
|------|---------|
| `types/api.ts` | Add ActionItem, DashboardV2Data types |
| `hooks/useRecentlyVisited.ts` | localStorage-based recent visits |
| `hooks/useTrackVisit.ts` | Wrapper for tracking visits |
| `components/dashboard/index.ts` | Barrel exports |
| `components/dashboard/ActionQueue.tsx` | Container component |
| `components/dashboard/ActionItem.tsx` | Individual item row |
| `components/dashboard/UrgencyTierSection.tsx` | Collapsible tier |
| `components/dashboard/RecentlyVisited.tsx` | Horizontal scroll |
| `components/dashboard/PipelinePulse.tsx` | Pipeline summary |
| `components/dashboard/DashboardGreeting.tsx` | Header + summary |
| `components/dashboard/DashboardSkeleton.tsx` | Loading state |

### Frontend (Modified)

| File | Action | Purpose |
|------|--------|---------|
| `hooks/api/useDashboard.ts` | Add | `useDashboardV2()` hook |
| `pages/Dashboard.tsx` | Rewrite | Complete redesign |
| `pages/ContactDetail.tsx` | Add | Track visit |
| `pages/CompanyDetail.tsx` | Add | Track visit |
| `pages/DealDetail.tsx` | Add | Track visit |
| `pages/QuoteDetail.tsx` | Add | Track visit |
| Various mutation hooks | Modify | Add dashboard cache invalidation |

---

## Testing Checklist

### Functionality
- [ ] Dashboard loads with skeleton, then data
- [ ] Overdue section shows tasks past due date
- [ ] Overdue section shows quotes sent 5+ days ago
- [ ] Today section shows unread inbox items
- [ ] Today section shows tasks due today
- [ ] Today section shows today's bookings
- [ ] This Week section shows upcoming items
- [ ] Empty tiers don't render
- [ ] Empty state shows when no items
- [ ] Recently visited updates on detail page visits
- [ ] Recently visited persists across sessions
- [ ] Pipeline pulse collapses/expands
- [ ] Clicking items navigates to correct page
- [ ] Completing task updates dashboard

### Visual/UX
- [ ] Follows UI modernization (Inter font, soft colors)
- [ ] Urgency colors are subtle, not aggressive
- [ ] Loading skeleton matches layout structure
- [ ] Responsive on mobile
- [ ] Dark mode works correctly
- [ ] Animations are smooth (150-300ms)

### Performance
- [ ] Dashboard API responds < 500ms
- [ ] No N+1 queries in backend
- [ ] Frontend uses proper React Query caching
- [ ] Recently visited localStorage doesn't grow unbounded

### Production Audit Compliance
- [ ] No console.logs in production code
- [ ] Full TypeScript types (no `any`)
- [ ] Error boundaries catch failures
- [ ] Accessible (keyboard nav, ARIA labels)

---

## Rollback Plan

The old dashboard remains at `/dashboard` (v1 endpoint). If issues arise:

1. Revert `Dashboard.tsx` to previous version
2. Keep v2 backend for debugging
3. Old endpoint `/dashboard` still works

---

## Future Enhancements (Post-v1)

1. **Backend-synced recently visited** - Track across devices
2. **Customizable action types** - User picks what shows in queue
3. **Notification integration** - Unread notifications in summary
4. **Goal tracking** - Monthly/quarterly revenue goals
5. **Team view** - Manager sees team's overdue items
6. **AI insights** - "3 deals at risk this week"

---

## Required Reading for Implementation

Before implementing this plan, another Claude Code session (or developer) MUST read the following files to understand the codebase patterns, constraints, and context.

### Priority 1: Essential Context (Read First)

These files establish the architectural patterns and quality standards that MUST be followed:

| File | Purpose | Why Essential |
|------|---------|---------------|
| `docs/ARCHITECTURE.md` | System architecture overview | Understand module structure, tech stack, patterns |
| `docs/ARCHITECTURE_PATTERNS.md` | Advanced patterns (auth, React Query, etc.) | Critical for hooks, cache invalidation, API patterns |
| `docs/PRODUCTION_AUDIT.md` | Production readiness findings | Avoid creating new issues; follow quality standards |
| `docs/UI_MODERNIZATION_PLAN.md` | UI design philosophy | Follow Inter font, soft colors, reduced visual weight |
| `docs/UI_UX_AUDIT.md` | UX analysis and recommendations | Understand design direction and component patterns |

### Priority 2: Backend Files (For Phase 1)

Current dashboard implementation and related modules:

| File | Purpose |
|------|---------|
| `backend/src/modules/dashboard/dashboard.service.ts` | Current dashboard logic - extend this |
| `backend/src/modules/dashboard/dashboard.schema.ts` | Current Zod schemas - add v2 schemas here |
| `backend/src/modules/dashboard/dashboard.controller.ts` | Route handlers - add v2 handler |
| `backend/src/modules/dashboard/dashboard.routes.ts` | Route registration - add /v2 route |
| `backend/prisma/schema.prisma` | Database schema - understand all models |

Data source modules (to understand available data):

| File | Purpose |
|------|---------|
| `backend/src/modules/activities/activities.service.ts` | Task/activity queries |
| `backend/src/modules/inbox/inbox.service.ts` | Conversation queries |
| `backend/src/modules/quotes/quotes.service.ts` | Quote status queries |
| `backend/src/modules/deals/deals.service.ts` | Deal queries |
| `backend/src/modules/scheduler/scheduler.service.ts` | Booking queries |

**CRITICAL - Data Access (QC Requirement):**

| File | Purpose |
|------|---------|
| `backend/src/utils/dataAccess.ts` | **MUST USE** - `buildAccessFilter()` for all queries |

### Priority 3: Frontend Hooks (For Phase 2)

Understand existing React Query patterns:

| File | Purpose |
|------|---------|
| `frontend/src/hooks/api/useDashboard.ts` | Current dashboard hook - extend this |
| `frontend/src/hooks/api/useActivities.ts` | Activity hook patterns (mutations, optimistic updates) |
| `frontend/src/hooks/api/useInbox.ts` | Inbox patterns (polling, real-time) |
| `frontend/src/hooks/api/useQuotes.ts` | Quote mutation patterns |
| `frontend/src/hooks/api/useDeals.ts` | Deal patterns (kanban, cache invalidation) |
| `frontend/src/hooks/api/useScheduler.ts` | Booking types and patterns |
| `frontend/src/hooks/api/index.ts` | Barrel exports - add new hooks here |

### Priority 4: Frontend Types (For Phase 2)

| File | Purpose |
|------|---------|
| `frontend/src/types/api.ts` | All API types - add new dashboard types here |

### Priority 5: Frontend Components (For Phase 3)

Existing UI patterns to follow:

| File | Purpose |
|------|---------|
| `frontend/src/pages/Dashboard.tsx` | Current dashboard - will be rewritten |
| `frontend/src/components/ui/skeleton.tsx` | Skeleton component pattern |
| `frontend/src/components/ui/button.tsx` | Button variants and styling |
| `frontend/src/components/ui/card.tsx` | Card component pattern |
| `frontend/src/components/ui/dashboard-card.tsx` | Dashboard-specific card pattern |
| `frontend/src/components/layout/PageContainer.tsx` | Page layout wrapper |
| `frontend/src/styles/globals.css` | CSS variables, colors, theme |
| `frontend/tailwind.config.js` | Tailwind configuration |

### Priority 6: Detail Pages (For Phase 5)

Pages that need recently-visited tracking:

| File | Purpose |
|------|---------|
| `frontend/src/pages/ContactDetail.tsx` | Add visit tracking |
| `frontend/src/pages/CompanyDetail.tsx` | Add visit tracking |
| `frontend/src/pages/DealDetail.tsx` | Add visit tracking |
| `frontend/src/pages/QuoteDetail.tsx` | Add visit tracking |
| `frontend/src/pages/Inbox.tsx` | Add conversation visit tracking |

### Priority 7: Mutation Hooks (For Phase 6)

Hooks that need dashboard cache invalidation:

| File | Purpose |
|------|---------|
| `frontend/src/hooks/api/useActivities.ts` | Add invalidation to useCompleteTask |
| `frontend/src/hooks/api/useQuotes.ts` | Add invalidation to useSendQuote |
| `frontend/src/hooks/api/useInbox.ts` | Add invalidation to useSendMessage |
| `frontend/src/hooks/api/useDeals.ts` | Add invalidation to useMoveDealStage |

### Quick Reference: File Paths

```
# Documentation (read first)
docs/ARCHITECTURE.md
docs/ARCHITECTURE_PATTERNS.md
docs/PRODUCTION_AUDIT.md
docs/UI_MODERNIZATION_PLAN.md
docs/UI_UX_AUDIT.md

# Backend - Dashboard module
backend/src/modules/dashboard/dashboard.service.ts
backend/src/modules/dashboard/dashboard.schema.ts
backend/src/modules/dashboard/dashboard.controller.ts
backend/src/modules/dashboard/dashboard.routes.ts

# Backend - Data sources
backend/src/modules/activities/activities.service.ts
backend/src/modules/inbox/inbox.service.ts
backend/src/modules/quotes/quotes.service.ts
backend/src/modules/deals/deals.service.ts
backend/src/modules/scheduler/scheduler.service.ts
backend/prisma/schema.prisma

# Backend - CRITICAL utilities (QC Requirement)
backend/src/utils/dataAccess.ts  # MUST USE buildAccessFilter() for all queries

# Frontend - Types
frontend/src/types/api.ts

# Frontend - Hooks
frontend/src/hooks/api/useDashboard.ts
frontend/src/hooks/api/useActivities.ts
frontend/src/hooks/api/useInbox.ts
frontend/src/hooks/api/useQuotes.ts
frontend/src/hooks/api/useDeals.ts
frontend/src/hooks/api/useScheduler.ts
frontend/src/hooks/api/index.ts

# Frontend - Components
frontend/src/pages/Dashboard.tsx
frontend/src/components/ui/skeleton.tsx
frontend/src/components/ui/button.tsx
frontend/src/components/ui/card.tsx
frontend/src/components/ui/dashboard-card.tsx
frontend/src/components/layout/PageContainer.tsx
frontend/src/styles/globals.css
frontend/tailwind.config.js

# Frontend - Detail pages (for visit tracking)
frontend/src/pages/ContactDetail.tsx
frontend/src/pages/CompanyDetail.tsx
frontend/src/pages/DealDetail.tsx
frontend/src/pages/QuoteDetail.tsx
frontend/src/pages/Inbox.tsx

# Frontend - App structure
frontend/src/App.tsx
frontend/src/main.tsx
frontend/src/lib/api.ts
```

### Key Patterns to Understand Before Coding

1. **React Query patterns** - Read `useDeals.ts` for optimistic updates, cache invalidation
2. **Zod schema patterns** - Read `dashboard.schema.ts` for backend validation
3. **Component composition** - Read `DashboardCard` for reusable patterns
4. **CSS variables** - Read `globals.css` for color tokens
5. **Skeleton loading** - Read `skeleton.tsx` for loading state pattern
6. **API response format** - Read `types/api.ts` for `ApiResponse<T>` wrapper

---

## References

- [Notion Home: Everything You Need to Know](https://thomasjfrank.com/notion-home-everything-you-need-to-know/)
- [Notion Help: Home and My Tasks](https://www.notion.com/help/home-and-my-tasks)
- [UI Modernization Plan](./UI_MODERNIZATION_PLAN.md)
- [Production Audit](./PRODUCTION_AUDIT.md)
- [Architecture Patterns](./ARCHITECTURE_PATTERNS.md)

---

## Post-Implementation QC Audit: Visual/UX Failures

**Date:** January 13, 2026
**Status:** REVISION REQUIRED

### What Went Wrong

The initial implementation passed backend data correctness but **failed visual/UX execution**. The plan focused on data queries and business logic without adequate visual specifications.

### Critical Issues Identified

| Issue | Impact | Root Cause |
|-------|--------|------------|
| **No section containment** | 15+ items create massive vertical scroll | Plan showed ~3-5 items in mockups but never specified max-height or scroll behavior |
| **Recently Visited as vertical list** | Takes up excessive space, feels old-school | Plan mentioned "horizontal scroll" in mockup but no component specification |
| **Generic/ugly visual design** | 3/10 visual rating from stakeholder | No design tokens, padding specs, or reference to existing modernized components |
| **Pipeline Pulse missing user filter** | Shows wrong pipeline data | Didn't carry over userDefaultPipelineId logic from v1 dashboard |

### Missing Specifications (Now Added)

---

## Phase 7: Visual/UX Revision (MANDATORY)

This phase addresses the post-implementation QC failures. All specifications here are **MANDATORY**.

### 7.1: Section Containment (CRITICAL)

Each urgency tier section MUST have bounded height with internal scroll:

```tsx
// UrgencyTierSection.tsx - REVISED

const MAX_VISIBLE_ITEMS = 5
const SECTION_MAX_HEIGHT = '320px' // ~5 items visible

interface UrgencyTierSectionProps {
  tier: UrgencyTier
  items: ActionItem[]
  defaultExpanded?: boolean
}

export function UrgencyTierSection({ tier, items, defaultExpanded = true }: UrgencyTierSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const [showAll, setShowAll] = useState(false)

  const visibleItems = showAll ? items : items.slice(0, MAX_VISIBLE_ITEMS)
  const hasMore = items.length > MAX_VISIBLE_ITEMS

  return (
    <div className="rounded-lg border border-border/50 bg-card">
      {/* Header - clickable to expand/collapse */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between p-3 hover:bg-muted/30"
      >
        {/* ... header content ... */}
      </button>

      {/* Content with bounded height */}
      {isExpanded && (
        <div className="border-t border-border/50">
          <ScrollArea style={{ maxHeight: SECTION_MAX_HEIGHT }}>
            <div className="p-2 space-y-1">
              {visibleItems.map((item) => (
                <ActionItemCard key={`${item.type}-${item.id}`} item={item} />
              ))}
            </div>
          </ScrollArea>

          {/* Show more/less toggle */}
          {hasMore && (
            <div className="border-t border-border/50 p-2">
              <button
                onClick={() => setShowAll(!showAll)}
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground py-1"
              >
                {showAll ? 'Show less' : `Show all ${items.length} items`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
```

### 7.2: Recently Visited - Horizontal Pill Scroll (CRITICAL)

Recently Visited MUST be horizontal scroll with compact pills, NOT a vertical list:

```tsx
// RecentlyVisited.tsx - REVISED

export function RecentlyVisited({ items }: { items: RecentlyVisitedItem[] }) {
  if (items.length === 0) return null

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-1">
        Recently Visited
      </h3>

      {/* Horizontal scroll container */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
        {items.map((item) => (
          <Link
            key={`${item.type}-${item.id}`}
            to={item.href}
            className={cn(
              'flex-shrink-0 flex items-center gap-2',
              'px-3 py-1.5 rounded-full',
              'bg-muted/50 hover:bg-muted',
              'text-sm transition-colors',
              'border border-transparent hover:border-border/50'
            )}
          >
            <EntityIcon type={item.type} className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="truncate max-w-[120px]">{item.title}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

// Entity icon mapping
function EntityIcon({ type, className }: { type: RecentItemType; className?: string }) {
  const icons = {
    contact: Users,
    company: Building2,
    deal: Handshake,
    quote: FileText,
    activity: CheckCircle2,
  }
  const Icon = icons[type]
  return <Icon className={className} />
}
```

**Position:** Between DashboardSummary and ActionQueue (always visible, even with 0 action items).

**CSS for scrollbar hiding:**
```css
/* globals.css */
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
```

### 7.3: Visual Design Tokens (MANDATORY)

Reference `UI_MODERNIZATION_PLAN.md` for all styling. These are the REQUIRED tokens:

| Element | Current (Wrong) | Required |
|---------|-----------------|----------|
| Card padding | `p-4` | `p-2.5` or `p-3` |
| Card border | `border` | `border border-border/50` (lighter) |
| Card shadow | none | `shadow-sm` on hover only |
| Item gap | `space-y-2` | `space-y-1` |
| Badge padding | `px-2 py-0.5` | `px-1.5 py-0.5` (compact) |
| Icon size | `h-5 w-5` | `h-4 w-4` |
| Section header | `text-sm font-semibold` | `text-xs font-medium uppercase tracking-wider` |

### 7.4: ActionItemCard - Compact Redesign (MANDATORY)

```tsx
// ActionItemCard.tsx - REVISED

export function ActionItemCard({ item, onComplete, isCompletable }: ActionItemCardProps) {
  const Icon = typeIcons[item.type]
  const isOverdue = item.urgencyTier === 'overdue'

  return (
    <Link
      to={item.href}
      className={cn(
        'group flex items-center gap-2.5 rounded-md p-2.5 transition-all',
        // Subtle urgency backgrounds (not aggressive)
        isOverdue
          ? 'bg-red-500/5 hover:bg-red-500/10 border-l-2 border-l-red-500/50'
          : 'hover:bg-muted/50',
      )}
    >
      {/* Compact icon */}
      <div className={cn(
        'shrink-0 rounded-md p-1.5',
        'bg-muted/50 group-hover:bg-muted',
        typeColors[item.type]
      )}>
        <Icon className="h-3.5 w-3.5" />
      </div>

      {/* Content - tighter spacing */}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-tight truncate">
          {item.title}
        </p>
        {item.subtitle && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {item.subtitle}
          </p>
        )}
      </div>

      {/* Compact urgency label */}
      <span className={cn(
        'shrink-0 text-xs',
        isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : 'text-muted-foreground'
      )}>
        {item.urgencyLabel}
      </span>

      {/* Complete button for tasks - only on hover */}
      {isCompletable && item.type === 'task' && onComplete && (
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onComplete(item.id)
          }}
          className="shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-primary/10 transition-all"
        >
          <CheckCircle2 className="h-4 w-4 text-muted-foreground hover:text-primary" />
        </button>
      )}
    </Link>
  )
}
```

### 7.5: Pipeline Pulse - User Pipeline Filter Fix (BACKEND)

The `getPipelinePulse` method MUST use user's preferred pipeline like v1 dashboard:

```typescript
// dashboard.service.ts - REVISED getPipelinePulse

private async getPipelinePulse(
  request: FastifyRequest,
  sevenDaysAgo: Date
): Promise<PipelinePulse | null> {
  const tenantId = request.tenant!.id
  const userId = request.userId!

  // GET USER'S PREFERRED PIPELINE (like v1 getPipelineData)
  const tenantUser = await prisma.tenantUser.findUnique({
    where: { tenantId_userId: { tenantId, userId } },
    select: { settings: true },
  })

  const userSettings = tenantUser?.settings as Record<string, unknown> | null
  const userDefaultPipelineId = typeof userSettings?.defaultPipelineId === 'string'
    ? userSettings.defaultPipelineId
    : null

  // Build pipeline filter
  let pipelineFilter: { pipelineId?: string } = {}

  if (userDefaultPipelineId) {
    // Verify pipeline exists and belongs to tenant
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: userDefaultPipelineId, tenantId, deletedAt: null },
    })
    if (pipeline) {
      pipelineFilter = { pipelineId: userDefaultPipelineId }
    }
  }

  // If no user preference, use tenant default
  if (!pipelineFilter.pipelineId) {
    const defaultPipeline = await prisma.pipeline.findFirst({
      where: { tenantId, deletedAt: null },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    })
    if (defaultPipeline) {
      pipelineFilter = { pipelineId: defaultPipeline.id }
    }
  }

  // If still no pipeline, return null
  if (!pipelineFilter.pipelineId) {
    return null
  }

  const dealFilter = {
    ...buildAccessFilter(request, 'ownerId'),
    ...pipelineFilter,
    deletedAt: null,
    isWon: false,
    isLost: false,
  }

  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const endOfMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)

  const [closingThisMonth, stalledDeals, activeDeals] = await Promise.all([
    prisma.deal.aggregate({
      where: {
        ...dealFilter,
        expectedCloseDate: { gte: startOfMonth, lte: endOfMonth },
      },
      _sum: { value: true },
    }),

    prisma.deal.count({
      where: {
        ...dealFilter,
        stageEnteredAt: { lt: sevenDaysAgo },
      },
    }),

    prisma.deal.count({
      where: dealFilter,
    }),
  ])

  return {
    closingThisMonth: Number(closingThisMonth._sum.value) || 0,
    monthlyGoal: null,
    goalProgress: null,
    stalledDeals,
    activeDeals,
  }
}
```

### 7.6: Dashboard Page Layout - Revised Order

```tsx
// DashboardV2.tsx - REVISED layout order

export default function DashboardV2() {
  const { data, isLoading, error } = useDashboardV2()
  const { items: recentItems, removeItem, clearAll } = useRecentlyVisited()

  // ... loading/error handling ...

  return (
    <PageContainer className="max-w-3xl space-y-6">
      {/* 1. Greeting and summary */}
      <DashboardSummary
        greeting={data.greeting}
        summary={data.summary}
      />

      {/* 2. Recently visited - ALWAYS visible, horizontal pills */}
      <RecentlyVisited items={recentItems} />

      {/* 3. Action queue with contained sections */}
      <ActionQueue
        items={data.actionItems}
        onCompleteTask={handleCompleteTask}
      />

      {/* 4. Pipeline pulse - collapsible, at bottom */}
      <PipelinePulse
        data={data.pipelinePulse}
        defaultOpen={true}
      />
    </PageContainer>
  )
}
```

---

## QC Process Improvements

For future plans, REQUIRE these sections:

### Visual Constraints Checklist

- [ ] Max height for scrollable sections specified
- [ ] What happens with 0 items? 1 item? 50 items?
- [ ] Padding values explicitly stated (not "small" - say "p-2.5")
- [ ] Shadow specifications (none, sm, md)
- [ ] Hover state details
- [ ] Mobile responsive behavior

### Component Specification Template

For each component, require:

```markdown
### ComponentName

**Layout:** [grid/flex/stack] with [specific gaps]
**Dimensions:** min-height: X, max-height: Y, padding: Z
**Colors:** background: X, border: Y, text: Z
**States:** default, hover, active, disabled, loading
**Reference:** "Similar to X component in Y file"
```

### Design Token Reference

Always include:

```markdown
### Design Tokens (from UI_MODERNIZATION_PLAN.md)

| Token | Value | Usage |
|-------|-------|-------|
| --border | 220 13% 91% | Card borders |
| shadow-sm | 0 1px 2px rgba(0,0,0,0.05) | Hover cards |
| rounded-md | 0.375rem | Buttons, badges |
| text-xs | 0.75rem | Subtitles, labels |
```

---

## Implementation Checklist - Phase 7

- [ ] Update ActionQueue with max-height and ScrollArea
- [ ] Rewrite RecentlyVisited as horizontal pill scroll
- [ ] Add scrollbar-hide utility class to globals.css
- [ ] Update ActionItemCard with compact styling
- [ ] Fix getPipelinePulse to use user's defaultPipelineId
- [ ] Update DashboardV2 page layout order
- [ ] Verify TypeScript compiles
- [ ] Visual QA review before commit
