/**
 * dashboard.service.ts - Business Logic for Dashboard Data Aggregation
 *
 * This service is the heart of the dashboard module. It aggregates data from
 * multiple database tables into a single, optimized response. This approach
 * dramatically reduces the number of HTTP requests the frontend needs to make.
 *
 * Performance optimizations:
 * 1. COUNT queries instead of fetching full records for statistics
 * 2. Promise.all for running independent queries in parallel
 * 3. Selective field fetching (select) to minimize data transfer
 * 4. Explicit LIMIT clauses to cap result sizes
 * 5. Grouped aggregations (groupBy) instead of multiple COUNT queries
 *
 * Data access control:
 * - V1 dashboard: Tenant-wide data (all users see same counts)
 * - V2 dashboard: Uses buildAccessFilter() to respect user's data access level
 *   - Global: See all tenant data
 *   - Team: See own + teammates' data
 *   - Own: See only own data
 *
 * Timezone handling:
 * - User's timezone is stored in TenantUser.settings.timezone
 * - Default timezone is 'Africa/Johannesburg' (South Africa)
 * - All date comparisons use the user's local timezone
 *
 * @module DashboardService
 */

import type { FastifyRequest } from 'fastify'
import { startOfDay, addDays, subDays, differenceInDays, formatDistanceToNow } from 'date-fns'
import { toZonedTime } from 'date-fns-tz'
import { prisma } from '../../config/index.js'
import { buildAccessFilter } from '../../utils/dataAccess.js'
import type {
  DashboardResponse,
  DashboardTask,
  DashboardDeal,
  DashboardActivity,
  DashboardPipeline,
  DashboardV2Response,
  ActionItem,
  UrgencyTier,
  PipelinePulse,
} from './dashboard.schema.js'

/**
 * DashboardService
 *
 * Provides aggregated dashboard data in a single database round-trip where possible.
 * This service is optimized for performance by:
 * 1. Using COUNT queries instead of fetching full records for statistics
 * 2. Running independent queries in parallel with Promise.all
 * 3. Using selective field fetching (select) to minimize data transfer
 * 4. Limiting result sets to only what's displayed on the dashboard
 */
export class DashboardService {
  /**
   * Get all dashboard data in a single API call (V1)
   *
   * This aggregates:
   * - Counts for contacts, companies, active deals, pipeline value
   * - Top 10 upcoming tasks (incomplete, sorted by due date)
   * - Top 4 deals by value (active only)
   * - Last 5 recent activities
   * - Pipeline stages with deal counts and values (uses user's preferred pipeline)
   *
   * All queries run in parallel via Promise.all for maximum performance.
   * Total database round-trips: 7 (but all concurrent)
   *
   * @param request - Fastify request with tenant and user context
   * @returns Promise<DashboardResponse> - Aggregated dashboard data
   */
  async getDashboardData(request: FastifyRequest): Promise<DashboardResponse> {
    // Extract tenant and user IDs from authenticated request
    const tenantId = request.tenant!.id
    const userId = request.userId!

    // Run all independent queries in parallel for maximum performance
    // Each query is independent and doesn't depend on results from others
    const [contactsCount, companiesCount, dealsStats, tasks, topDeals, recentActivity, pipeline] = await Promise.all([
      // Count contacts - simple count query
      prisma.contact.count({
        where: { tenantId, deletedAt: null },
      }),

      // Count companies - simple count query
      prisma.company.count({
        where: { tenantId, deletedAt: null },
      }),

      // Get active deals count and total value in one query using aggregation
      // This is more efficient than two separate queries (count + sum)
      prisma.deal.aggregate({
        where: {
          tenantId,
          deletedAt: null,
          isWon: { not: true }, // Exclude won deals
          isLost: { not: true }, // Exclude lost deals
        },
        _count: true,
        _sum: { value: true },
      }),

      // Get upcoming tasks (incomplete, sorted by due date)
      this.getUpcomingTasks(tenantId),

      // Get top deals by value
      this.getTopDeals(tenantId),

      // Get recent activities
      this.getRecentActivity(tenantId),

      // Get pipeline with stage counts (uses user's preferred pipeline if set)
      this.getPipelineData(tenantId, userId),
    ])

    // Return the aggregated response
    return {
      counts: {
        contacts: contactsCount,
        companies: companiesCount,
        activeDeals: dealsStats._count,
        // Convert Decimal to number, default to 0 if null
        pipelineValue: Number(dealsStats._sum.value) || 0,
      },
      tasks,
      topDeals,
      recentActivity,
      pipeline,
    }
  }

  /**
   * Get upcoming incomplete tasks sorted by due date
   *
   * Fetches tasks that:
   * - Belong to the tenant
   * - Are not deleted
   * - Are of type 'task' (not email, call, etc.)
   * - Are not completed
   *
   * Limited to 10 tasks to keep the dashboard focused.
   *
   * @param tenantId - The tenant ID to filter by
   * @returns Promise<DashboardTask[]> - Array of task objects
   */
  private async getUpcomingTasks(tenantId: string): Promise<DashboardTask[]> {
    const tasks = await prisma.activity.findMany({
      where: {
        tenantId,
        deletedAt: null,
        type: 'task',
        completedAt: null, // Only incomplete tasks
      },
      select: {
        id: true,
        subject: true,
        description: true,
        dueDate: true,
        priority: true,
        completedAt: true,
        // Include related contact info for display
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        // Include owner info for attribution
        owner: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: [
        { dueDate: 'asc' }, // Soonest due first
        { createdAt: 'asc' }, // Then by creation date
      ],
      take: 10, // Limit to 10 tasks
    })

    // Map to response format, converting dates to ISO strings
    return tasks.map((task) => ({
      id: task.id,
      subject: task.subject,
      description: task.description,
      dueDate: task.dueDate?.toISOString() ?? null,
      priority: task.priority,
      completedAt: task.completedAt?.toISOString() ?? null,
      contact: task.contact,
      owner: task.owner,
    }))
  }

  /**
   * Get top deals by value (active only)
   *
   * Fetches active deals (not won, not lost) sorted by value descending.
   * Limited to 4 deals for the "Hot Deals" widget.
   *
   * @param tenantId - The tenant ID to filter by
   * @returns Promise<DashboardDeal[]> - Array of deal objects
   */
  private async getTopDeals(tenantId: string): Promise<DashboardDeal[]> {
    const deals = await prisma.deal.findMany({
      where: {
        tenantId,
        deletedAt: null,
        isWon: { not: true },
        isLost: { not: true },
      },
      select: {
        id: true,
        name: true,
        value: true,
        probability: true,
        // Include stage info for pipeline context
        stage: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
        // Include contact for display
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { value: 'desc' }, // Highest value first
      take: 4, // Top 4 deals
    })

    // Map to response format, converting Decimal to number
    return deals.map((deal) => ({
      id: deal.id,
      name: deal.name,
      value: Number(deal.value), // Convert Prisma Decimal to number
      probability: deal.probability,
      stage: deal.stage,
      contact: deal.contact,
    }))
  }

  /**
   * Get recent activities (last 5)
   *
   * Fetches the most recent activities of any type for the activity feed.
   * Activities include calls, emails, meetings, tasks, notes, etc.
   *
   * @param tenantId - The tenant ID to filter by
   * @returns Promise<DashboardActivity[]> - Array of activity objects
   */
  private async getRecentActivity(tenantId: string): Promise<DashboardActivity[]> {
    const activities = await prisma.activity.findMany({
      where: {
        tenantId,
        deletedAt: null,
      },
      select: {
        id: true,
        type: true,
        subject: true,
        description: true,
        createdAt: true,
        // Include owner for attribution
        owner: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' }, // Most recent first
      take: 5, // Last 5 activities
    })

    // Map to response format
    return activities.map((activity) => ({
      id: activity.id,
      type: activity.type,
      subject: activity.subject,
      description: activity.description,
      createdAt: activity.createdAt.toISOString(),
      owner: activity.owner,
    }))
  }

  /**
   * Get pipeline data with stage counts and values
   *
   * Priority order for pipeline selection:
   * 1. User's preferred pipeline (from TenantUser.settings.defaultPipelineId)
   * 2. Tenant's default pipeline (Pipeline.isDefault = true)
   * 3. First available pipeline (sorted by name)
   *
   * This ensures the dashboard reflects the user's pipeline preference set in Settings
   * or when switching pipelines on the Deals page.
   *
   * @param tenantId - The tenant ID to filter by
   * @param userId - The user ID for pipeline preference lookup
   * @returns Promise<DashboardPipeline | null> - Pipeline with stage stats, or null if none exists
   */
  private async getPipelineData(tenantId: string, userId: string): Promise<DashboardPipeline | null> {
    // First, check if user has a preferred pipeline set in their settings
    const tenantUser = await prisma.tenantUser.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
      select: { settings: true },
    })

    // Extract defaultPipelineId from JSON settings
    const userSettings = tenantUser?.settings as Record<string, unknown> | null
    const userDefaultPipelineId =
      typeof userSettings?.defaultPipelineId === 'string' ? userSettings.defaultPipelineId : null

    let pipeline = null

    // Try to use user's preferred pipeline if set
    if (userDefaultPipelineId) {
      pipeline = await prisma.pipeline.findFirst({
        where: { id: userDefaultPipelineId, tenantId, deletedAt: null },
        select: {
          id: true,
          name: true,
          stages: {
            orderBy: { order: 'asc' },
            select: {
              id: true,
              name: true,
              color: true,
              order: true,
            },
          },
        },
      })
    }

    // Fall back to tenant's default pipeline or first available
    if (!pipeline) {
      pipeline = await prisma.pipeline.findFirst({
        where: { tenantId, deletedAt: null },
        // isDefault=true first, then by name
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          stages: {
            orderBy: { order: 'asc' },
            select: {
              id: true,
              name: true,
              color: true,
              order: true,
            },
          },
        },
      })
    }

    // No pipeline found - return null
    if (!pipeline) {
      return null
    }

    // Get deal counts and values per stage in a single query using groupBy
    // This is much more efficient than querying each stage separately
    const stageStats = await prisma.deal.groupBy({
      by: ['stageId'],
      where: {
        pipelineId: pipeline.id,
        tenantId,
        deletedAt: null,
      },
      _count: true,
      _sum: { value: true },
    })

    // Create a map for quick lookup when building the response
    const statsMap = new Map(stageStats.map((s) => [s.stageId, { count: s._count, value: Number(s._sum.value) || 0 }]))

    // Build the final response with stage stats merged in
    return {
      id: pipeline.id,
      name: pipeline.name,
      stages: pipeline.stages.map((stage) => {
        const stats = statsMap.get(stage.id) || { count: 0, value: 0 }
        return {
          id: stage.id,
          name: stage.name,
          color: stage.color,
          order: stage.order,
          dealsCount: stats.count,
          totalValue: stats.value,
        }
      }),
    }
  }

  // =============================================================================
  // Dashboard V2 - Action Queue Based Dashboard
  // =============================================================================

  /**
   * Get Dashboard V2 data - urgency-focused action queue
   *
   * This aggregates actionable items from:
   * - Tasks (overdue, today, this week)
   * - Inbox conversations (unread)
   * - Quotes (pending response)
   * - Deals (closing soon)
   * - Bookings (today, this week)
   *
   * All queries respect data access levels via buildAccessFilter()
   *
   * Performance notes:
   * - 10 parallel queries via Promise.all
   * - Each query has explicit LIMIT to cap results
   * - All date calculations use user's timezone
   *
   * @param request - Fastify request with auth context
   * @returns Promise<DashboardV2Response> - Action queue dashboard data
   */
  async getDashboardV2(request: FastifyRequest): Promise<DashboardV2Response> {
    const userId = request.userId!

    // Get user timezone from settings (default to Africa/Johannesburg)
    const tenantUser = await prisma.tenantUser.findUnique({
      where: { tenantId_userId: { tenantId: request.tenant!.id, userId } },
      select: { settings: true },
    })
    const userSettings = tenantUser?.settings as Record<string, unknown> | null
    const timezone = (userSettings?.timezone as string) || 'Africa/Johannesburg'

    // Calculate date boundaries in user's timezone
    // These are used for grouping items into urgency tiers
    const now = toZonedTime(new Date(), timezone)
    const today = startOfDay(now)
    const tomorrow = addDays(today, 1)
    const endOfWeek = addDays(today, 7)
    const fiveDaysAgo = subDays(now, 5) // For pending quotes
    const sevenDaysAgo = subDays(now, 7) // For stalled deals

    // Build access filters for different entity types
    // These respect the user's data access level (Global, Team, Own)
    const taskFilter = buildAccessFilter(request, 'ownerId')
    const dealFilter = buildAccessFilter(request, 'ownerId')
    const quoteFilter = buildAccessFilter(request, 'ownerId')
    const tenantId = request.tenant!.id

    // Run all queries in parallel with explicit limits
    // This minimizes total wait time by executing concurrently
    const [
      overdueTasks,
      todayTasks,
      weekTasks,
      unreadConversations,
      pendingQuotes,
      dealsClosingSoon,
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
        select: {
          id: true,
          subject: true,
          dueDate: true,
          priority: true,
          contact: { select: { id: true, firstName: true, lastName: true } },
        },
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
        select: {
          id: true,
          subject: true,
          dueDate: true,
          priority: true,
          contact: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { dueDate: 'asc' },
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
        select: {
          id: true,
          subject: true,
          dueDate: true,
          priority: true,
          contact: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { dueDate: 'asc' },
        take: 20,
      }),

      // UNREAD CONVERSATIONS - tenant-wide (limit: 15)
      // Inbox messages don't have ownerId, so filtered by tenant
      prisma.conversation.findMany({
        where: {
          tenantId,
          status: 'open',
          unreadCount: { gt: 0 },
        },
        select: {
          id: true,
          subject: true,
          senderName: true,
          senderEmail: true,
          channel: true,
          lastMessageAt: true,
          unreadCount: true,
          contact: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { lastMessageAt: 'desc' },
        take: 15,
      }),

      // PENDING QUOTES: status='sent' (limit: 10)
      // Quotes that have been sent but not yet accepted/rejected
      prisma.quote.findMany({
        where: {
          ...quoteFilter,
          status: 'sent',
          deletedAt: null,
        },
        select: {
          id: true,
          quoteNumber: true,
          total: true,
          sentAt: true,
          contact: { select: { id: true, firstName: true, lastName: true } },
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
        select: {
          id: true,
          name: true,
          value: true,
          expectedCloseDate: true,
          stage: { select: { id: true, name: true } },
          contact: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { expectedCloseDate: 'asc' },
        take: 10,
      }),

      // PIPELINE PULSE - summary stats for the pipeline widget
      this.getPipelinePulseV2(request, sevenDaysAgo),

      // USER for greeting - need first name
      prisma.user.findUnique({
        where: { id: userId },
        select: { firstName: true },
      }),
    ])

    // Build action items from each source
    // All items are converted to a unified ActionItem format
    const actionItems: ActionItem[] = []

    // Map overdue tasks - these are highest priority
    for (const task of overdueTasks) {
      const daysOverdue = task.dueDate ? differenceInDays(now, task.dueDate) : 0
      actionItems.push({
        id: task.id,
        type: 'task',
        title: task.subject,
        subtitle: this.buildTaskSubtitle(task),
        urgencyTier: 'overdue',
        urgencyLabel: daysOverdue === 1 ? '1 day late' : `${daysOverdue} days late`,
        timestamp: task.dueDate?.toISOString() ?? now.toISOString(),
        metadata: {
          priority: task.priority,
          contactName: task.contact ? `${task.contact.firstName} ${task.contact.lastName}` : null,
        },
        href: `/activities/${task.id}`,
      })
    }

    // Map pending quotes - split into overdue (5+ days) and recent
    for (const quote of pendingQuotes) {
      const daysSinceSent = quote.sentAt ? differenceInDays(now, quote.sentAt) : 0
      const isOverdue = daysSinceSent >= 5 // Quotes pending 5+ days are considered stale

      actionItems.push({
        id: quote.id,
        type: 'quote',
        title: `Quote ${quote.quoteNumber} awaiting response`,
        subtitle: this.buildQuoteSubtitle(quote),
        urgencyTier: isOverdue ? 'overdue' : 'this_week',
        urgencyLabel: isOverdue
          ? `Sent ${daysSinceSent} days ago`
          : `Sent ${daysSinceSent === 0 ? 'today' : daysSinceSent === 1 ? 'yesterday' : `${daysSinceSent} days ago`}`,
        timestamp: quote.sentAt?.toISOString() ?? now.toISOString(),
        metadata: {
          value: Number(quote.total),
          quoteNumber: quote.quoteNumber,
          contactName: quote.contact ? `${quote.contact.firstName} ${quote.contact.lastName}` : null,
        },
        href: `/quotes/${quote.id}`,
      })
    }

    // Map unread conversations (always "today" tier since they need attention now)
    for (const conv of unreadConversations) {
      const timeAgo = conv.lastMessageAt ? formatDistanceToNow(conv.lastMessageAt, { addSuffix: false }) : 'recently'

      actionItems.push({
        id: conv.id,
        type: 'inbox',
        title: conv.subject || `Message from ${conv.senderName || conv.senderEmail || 'Unknown'}`,
        subtitle: `Inbox · ${conv.channel} · ${conv.unreadCount} unread`,
        urgencyTier: 'today',
        urgencyLabel: `${timeAgo} ago`,
        timestamp: conv.lastMessageAt?.toISOString() ?? now.toISOString(),
        metadata: {
          channel: conv.channel,
          contactName: conv.contact ? `${conv.contact.firstName} ${conv.contact.lastName}` : conv.senderName,
        },
        href: `/inbox?conversation=${conv.id}`,
      })
    }

    // Map today tasks
    for (const task of todayTasks) {
      actionItems.push({
        id: task.id,
        type: 'task',
        title: task.subject,
        subtitle: this.buildTaskSubtitle(task),
        urgencyTier: 'today',
        urgencyLabel: 'Due today',
        timestamp: task.dueDate?.toISOString() ?? now.toISOString(),
        metadata: {
          priority: task.priority,
          contactName: task.contact ? `${task.contact.firstName} ${task.contact.lastName}` : null,
        },
        href: `/activities/${task.id}`,
      })
    }

    // Map week tasks - include day name in label
    for (const task of weekTasks) {
      const dueDate = task.dueDate ? toZonedTime(task.dueDate, timezone) : null
      const dayLabel = dueDate ? dueDate.toLocaleDateString('en-ZA', { weekday: 'long' }) : 'This week'

      actionItems.push({
        id: task.id,
        type: 'task',
        title: task.subject,
        subtitle: this.buildTaskSubtitle(task),
        urgencyTier: 'this_week',
        urgencyLabel: differenceInDays(task.dueDate!, today) === 1 ? 'Tomorrow' : dayLabel,
        timestamp: task.dueDate?.toISOString() ?? now.toISOString(),
        metadata: {
          priority: task.priority,
          contactName: task.contact ? `${task.contact.firstName} ${task.contact.lastName}` : null,
        },
        href: `/activities/${task.id}`,
      })
    }

    // Map deals closing soon - include day name and stage
    for (const deal of dealsClosingSoon) {
      const closeDate = deal.expectedCloseDate ? toZonedTime(deal.expectedCloseDate, timezone) : null
      const dayLabel = closeDate ? closeDate.toLocaleDateString('en-ZA', { weekday: 'long' }) : 'This week'

      actionItems.push({
        id: deal.id,
        type: 'deal',
        title: `${deal.name} closing`,
        subtitle: `Deal · R${Number(deal.value).toLocaleString()} · ${deal.stage?.name || 'Unknown stage'}`,
        urgencyTier: 'this_week',
        urgencyLabel: differenceInDays(deal.expectedCloseDate!, today) === 1 ? 'Tomorrow' : dayLabel,
        timestamp: deal.expectedCloseDate?.toISOString() ?? now.toISOString(),
        metadata: {
          value: Number(deal.value),
          stage: deal.stage?.name ?? null,
          contactName: deal.contact ? `${deal.contact.firstName} ${deal.contact.lastName}` : null,
        },
        href: `/deals/${deal.id}`,
      })
    }

    // Sort action items: by tier (overdue first), then by timestamp
    // This ensures the most urgent items appear at the top
    const tierOrder: Record<UrgencyTier, number> = { overdue: 0, today: 1, this_week: 2 }
    actionItems.sort((a, b) => {
      const tierDiff = tierOrder[a.urgencyTier] - tierOrder[b.urgencyTier]
      if (tierDiff !== 0) return tierDiff
      return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    })

    // Return the complete dashboard response
    return {
      greeting: {
        name: user?.firstName || 'there',
        timeOfDay: this.getTimeOfDay(now),
      },
      summary: {
        overdueCount: actionItems.filter((i) => i.urgencyTier === 'overdue').length,
        todayCount: actionItems.filter((i) => i.urgencyTier === 'today').length,
        // bookings table was removed in a prior phase — always 0. Field kept in
        // the response shape until DashboardV2Response can be widened/dropped.
        meetingsToday: 0,
      },
      actionItems,
      pipelinePulse,
    }
  }

  /**
   * Build task subtitle from related entities
   *
   * Creates a formatted subtitle string showing:
   * - "Task" prefix
   * - Priority level (if set)
   * - Contact name or company name (if associated)
   *
   * Example: "Task · High priority · John Smith"
   *
   * @param task - Task object with related entities
   * @returns Formatted subtitle string
   */
  private buildTaskSubtitle(task: {
    priority: string | null
    contact: { firstName: string; lastName: string } | null
  }): string {
    const parts: string[] = ['Task']
    if (task.priority) {
      // Capitalize first letter of priority
      parts.push(`${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority`)
    }
    if (task.contact) {
      parts.push(`${task.contact.firstName} ${task.contact.lastName}`)
    }
    return parts.join(' · ')
  }

  /**
   * Build quote subtitle from related entities
   *
   * Creates a formatted subtitle string showing:
   * - "Quote" prefix
   * - Total value in ZAR
   * - Company name or contact name
   *
   * Example: "Quote · R125,000 · ACME Corp"
   *
   * @param quote - Quote object with related entities
   * @returns Formatted subtitle string
   */
  private buildQuoteSubtitle(quote: {
    total: unknown
    contact: { firstName: string; lastName: string } | null
  }): string {
    const parts: string[] = ['Quote']
    parts.push(`R${Number(quote.total).toLocaleString()}`)
    if (quote.contact) {
      parts.push(`${quote.contact.firstName} ${quote.contact.lastName}`)
    }
    return parts.join(' · ')
  }

  /**
   * Get time of day for greeting
   *
   * Determines the appropriate greeting based on current hour:
   * - Morning: 00:00 - 11:59
   * - Afternoon: 12:00 - 16:59
   * - Evening: 17:00 - 23:59
   *
   * @param date - Current date/time in user's timezone
   * @returns Time of day enum value
   */
  private getTimeOfDay(date: Date): 'morning' | 'afternoon' | 'evening' {
    const hour = date.getHours()
    if (hour < 12) return 'morning'
    if (hour < 17) return 'afternoon'
    return 'evening'
  }

  /**
   * Get Pipeline Pulse data
   * Shows closing value this month, stalled deals, and active count
   *
   * Uses user's preferred pipeline (defaultPipelineId) or tenant's default pipeline.
   * This matches the behavior of getPipelineData() for consistency.
   *
   * Metrics calculated:
   * - closingThisMonth: Sum of deal values expected to close this month
   * - stalledDeals: Count of deals stuck in same stage for 7+ days
   * - activeDeals: Total count of active (not won/lost) deals
   *
   * @param request - Fastify request with auth context
   * @param sevenDaysAgo - Date threshold for stalled deal detection
   * @returns Pipeline pulse data or null if no pipeline exists
   */
  private async getPipelinePulseV2(request: FastifyRequest, sevenDaysAgo: Date): Promise<PipelinePulse | null> {
    const dealFilter = buildAccessFilter(request, 'ownerId')
    const tenantId = request.tenant!.id
    const userId = request.userId!
    const now = new Date()
    // Calculate month boundaries for "closing this month" metric
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

    // Get user's preferred pipeline (same logic as getPipelineData)
    const tenantUser = await prisma.tenantUser.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
      select: { settings: true },
    })

    const userSettings = tenantUser?.settings as Record<string, unknown> | null
    const userDefaultPipelineId =
      typeof userSettings?.defaultPipelineId === 'string' ? userSettings.defaultPipelineId : null

    let pipelineId: string | null = null

    // Try user's preferred pipeline first
    if (userDefaultPipelineId) {
      const pipeline = await prisma.pipeline.findFirst({
        where: { id: userDefaultPipelineId, tenantId, deletedAt: null },
        select: { id: true, name: true },
      })
      if (pipeline) pipelineId = pipeline.id
    }

    // Fall back to tenant's default pipeline or first available
    if (!pipelineId) {
      const pipeline = await prisma.pipeline.findFirst({
        where: { tenantId, deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        select: { id: true, name: true },
      })
      if (pipeline) pipelineId = pipeline.id
    }

    // If no pipeline found, return null
    if (!pipelineId) return null

    // Build filter with pipeline constraint
    const pipelineFilter = { ...dealFilter, pipelineId }

    // Run all three queries in parallel
    const [closingThisMonth, stalledDeals, activeDeals] = await Promise.all([
      // Value of deals expected to close this month
      prisma.deal.aggregate({
        where: {
          ...pipelineFilter,
          deletedAt: null,
          isWon: false,
          isLost: false,
          expectedCloseDate: { gte: startOfMonth, lte: endOfMonth },
        },
        _sum: { value: true },
      }),

      // Deals stalled in same stage for 7+ days
      // Uses stageEnteredAt field to track when deal entered current stage
      prisma.deal.count({
        where: {
          ...pipelineFilter,
          deletedAt: null,
          isWon: false,
          isLost: false,
          stageEnteredAt: { lt: sevenDaysAgo },
        },
      }),

      // Total active deals
      prisma.deal.count({
        where: {
          ...pipelineFilter,
          deletedAt: null,
          isWon: false,
          isLost: false,
        },
      }),
    ])

    return {
      closingThisMonth: Number(closingThisMonth._sum.value) || 0,
      monthlyGoal: null, // Future: from tenant settings
      goalProgress: null, // Future: calculated from goal
      stalledDeals,
      activeDeals,
    }
  }
}
