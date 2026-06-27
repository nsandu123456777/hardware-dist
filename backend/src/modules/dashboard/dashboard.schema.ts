/**
 * dashboard.schema.ts - Zod Validation Schemas for Dashboard Data
 *
 * This module defines the data shapes (schemas) and TypeScript types for
 * all dashboard-related API responses using Zod.
 *
 * Zod is a TypeScript-first schema validation library that:
 * - Defines runtime validation rules
 * - Automatically infers TypeScript types from schemas
 * - Provides clear error messages for invalid data
 *
 * Schema organization:
 * - V1 schemas (dashboardXxxSchema): Traditional stats-based dashboard
 * - V2 schemas (actionItemSchema, etc.): Urgency-based action queue dashboard
 *
 * Usage pattern:
 * 1. Define Zod schema with validation rules
 * 2. Export TypeScript type using z.infer<typeof schema>
 * 3. Use type in service and controller files
 *
 * Note: These schemas are primarily for documentation and type safety.
 * Runtime validation is typically done by Prisma and the API layer.
 *
 * @module DashboardSchema
 */

import { z } from 'zod'

// =============================================================================
// Dashboard V1 Schemas - Traditional Stats-Based Dashboard
// =============================================================================

/**
 * Dashboard Response Schemas
 *
 * The dashboard endpoint aggregates data from multiple sources into a single
 * response to minimize HTTP requests and improve frontend loading performance.
 */

/**
 * Summary counts schema
 *
 * Top-level KPI metrics displayed at the top of the dashboard.
 * All values are integers.
 *
 * @property contacts - Total number of active contacts in tenant
 * @property companies - Total number of active companies in tenant
 * @property activeDeals - Number of deals not won or lost
 * @property pipelineValue - Sum of all active deal values (number, not currency formatted)
 */
// Summary counts schema
export const dashboardCountsSchema = z.object({
  contacts: z.number(),
  companies: z.number(),
  activeDeals: z.number(),
  pipelineValue: z.number(),
})

/**
 * Task schema for dashboard (simplified from full activity)
 *
 * Tasks are activities with type='task'. This schema includes only
 * the fields needed for the dashboard's task list widget.
 *
 * @property id - Unique task identifier
 * @property subject - Task title/subject
 * @property description - Optional task description
 * @property dueDate - ISO date string or null if no due date
 * @property priority - Priority level: 'low', 'medium', 'high', or 'urgent'
 * @property completedAt - ISO date string when completed, or null if pending
 * @property contact - Associated contact (if any)
 * @property owner - User who owns/created the task
 */
// Task schema for dashboard (simplified from full activity)
export const dashboardTaskSchema = z.object({
  id: z.string(),
  subject: z.string(),
  description: z.string().nullable(),
  dueDate: z.string().nullable(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).nullable(),
  completedAt: z.string().nullable(),
  contact: z
    .object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      email: z.string().nullable(),
    })
    .nullable(),
  owner: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    email: z.string(),
  }),
})

/**
 * Deal schema for dashboard (simplified from full deal)
 *
 * Only includes fields needed for the "Hot Deals" widget.
 * Deals are sorted by value descending in the query.
 *
 * @property id - Unique deal identifier
 * @property name - Deal name/title
 * @property value - Deal monetary value (number)
 * @property probability - Win probability percentage (0-100) or null
 * @property stage - Current pipeline stage with color for visual display
 * @property contact - Primary contact for this deal
 * @property company - Associated company
 */
// Deal schema for dashboard (simplified from full deal)
export const dashboardDealSchema = z.object({
  id: z.string(),
  name: z.string(),
  value: z.number(),
  probability: z.number().nullable(),
  stage: z
    .object({
      id: z.string(),
      name: z.string(),
      color: z.string(),
    })
    .nullable(),
  contact: z
    .object({
      id: z.string(),
      firstName: z.string(),
      lastName: z.string(),
    })
    .nullable(),
})

/**
 * Recent activity schema for dashboard
 *
 * Activities include calls, emails, meetings, tasks, notes, and various
 * system events. Used in the activity feed widget.
 *
 * @property id - Unique activity identifier
 * @property type - Activity type enum (see below)
 * @property subject - Activity subject/title
 * @property description - Optional activity description
 * @property createdAt - ISO date string when activity was created
 * @property owner - User who created the activity
 */
// Recent activity schema for dashboard
export const dashboardActivitySchema = z.object({
  id: z.string(),
  type: z.enum([
    'call',
    'email',
    'meeting',
    'task',
    'note',
    'quote_event',
    'invoice_event',
    'deal_event',
    'booking_event',
  ]),
  subject: z.string(),
  description: z.string().nullable(),
  createdAt: z.string(),
  owner: z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string(),
  }),
})

/**
 * Pipeline stage schema for dashboard
 *
 * Each stage includes aggregated deal statistics.
 *
 * @property id - Stage identifier
 * @property name - Stage name (e.g., "Qualified", "Proposal")
 * @property color - Hex color code for visual display
 * @property order - Sort order (0 = first stage)
 * @property dealsCount - Number of deals currently in this stage
 * @property totalValue - Sum of deal values in this stage
 */
// Pipeline stage schema for dashboard
export const dashboardPipelineStageSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  order: z.number(),
  dealsCount: z.number(),
  totalValue: z.number(),
})

/**
 * Pipeline summary schema
 *
 * The complete pipeline with all stages and their statistics.
 *
 * @property id - Pipeline identifier
 * @property name - Pipeline name
 * @property stages - Array of stages with deal counts and values
 */
// Pipeline summary schema
export const dashboardPipelineSchema = z.object({
  id: z.string(),
  name: z.string(),
  stages: z.array(dashboardPipelineStageSchema),
})

/**
 * Full dashboard response schema (V1)
 *
 * The complete response structure for GET /dashboard.
 *
 * @property counts - Summary KPI metrics
 * @property tasks - Array of upcoming tasks (max 10)
 * @property topDeals - Array of highest-value deals (max 4)
 * @property recentActivity - Array of recent activities (max 5)
 * @property pipeline - Pipeline data with stages, or null if no pipeline exists
 */
// Full dashboard response schema
export const dashboardResponseSchema = z.object({
  counts: dashboardCountsSchema,
  tasks: z.array(dashboardTaskSchema),
  topDeals: z.array(dashboardDealSchema),
  recentActivity: z.array(dashboardActivitySchema),
  pipeline: dashboardPipelineSchema.nullable(),
})

// Type exports (v1) - derived from Zod schemas
export type DashboardCounts = z.infer<typeof dashboardCountsSchema>
export type DashboardTask = z.infer<typeof dashboardTaskSchema>
export type DashboardDeal = z.infer<typeof dashboardDealSchema>
export type DashboardActivity = z.infer<typeof dashboardActivitySchema>
export type DashboardPipelineStage = z.infer<typeof dashboardPipelineStageSchema>
export type DashboardPipeline = z.infer<typeof dashboardPipelineSchema>
export type DashboardResponse = z.infer<typeof dashboardResponseSchema>

// =============================================================================
// Dashboard V2 Schemas - Action Queue Based Dashboard
// =============================================================================

/**
 * Action Item Types - unified view across tasks, inbox, quotes, deals, bookings
 *
 * These types represent the different sources of actionable items:
 * - task: Activities of type 'task' from the Activity table
 * - inbox: Unread conversations from the Conversation table
 * - quote: Quotes awaiting response from the Quote table
 * - deal: Deals closing soon from the Deal table
 * - booking: Upcoming meetings from the Booking table
 */
export const actionItemTypeSchema = z.enum(['task', 'inbox', 'quote', 'deal', 'booking'])

/**
 * Urgency Tier - groups action items by time sensitivity
 *
 * Items are categorized into three tiers:
 * - overdue: Past due date, needs immediate attention (red styling)
 * - today: Due today, urgent but not late (amber styling)
 * - this_week: Due within 7 days, can be planned (neutral styling)
 */
export const urgencyTierSchema = z.enum(['overdue', 'today', 'this_week'])

/**
 * Action Item - unified representation of any actionable item
 *
 * This schema normalizes items from different sources into a single format
 * that can be displayed in the action queue UI.
 *
 * @property id - Unique identifier from the source table
 * @property type - Source type (task, inbox, quote, deal, booking)
 * @property title - Main display text
 * @property subtitle - Secondary text with context (formatted by service)
 * @property urgencyTier - Time-based grouping
 * @property urgencyLabel - Human-readable urgency description (e.g., "2 days late")
 * @property timestamp - ISO date string for sorting
 * @property metadata - Type-specific additional data (optional fields)
 * @property href - Frontend route to navigate to item details
 */
export const actionItemSchema = z.object({
  id: z.string(),
  type: actionItemTypeSchema,
  title: z.string(),
  subtitle: z.string().nullable(),
  urgencyTier: urgencyTierSchema,
  urgencyLabel: z.string(),
  timestamp: z.string(),
  metadata: z.object({
    // Task-specific
    priority: z.enum(['low', 'medium', 'high', 'urgent']).nullable().optional(),
    // Inbox-specific
    channel: z.string().nullable().optional(),
    // Deal/Quote-specific
    value: z.number().nullable().optional(),
    stage: z.string().nullable().optional(),
    // Booking-specific
    duration: z.number().nullable().optional(),
    meetingLink: z.string().nullable().optional(),
    // Quote-specific
    quoteNumber: z.string().nullable().optional(),
    // Common - entity associations
    contactName: z.string().nullable().optional(),
    companyName: z.string().nullable().optional(),
  }),
  href: z.string(),
})

/**
 * Dashboard Summary - counts for header display
 *
 * These counts are shown prominently at the top of the dashboard
 * to give users an immediate sense of workload.
 *
 * @property overdueCount - Number of overdue items across all types
 * @property todayCount - Number of items due today
 * @property meetingsToday - Number of bookings scheduled for today
 */
export const dashboardV2SummarySchema = z.object({
  overdueCount: z.number(),
  todayCount: z.number(),
  meetingsToday: z.number(),
})

/**
 * Pipeline Pulse - compact pipeline overview
 *
 * A summarized view of the sales pipeline for the dashboard.
 * Shows key metrics without the full stage breakdown.
 *
 * @property closingThisMonth - Sum of deal values expected to close this month
 * @property monthlyGoal - Target value for the month (null if not configured)
 * @property goalProgress - Percentage progress toward goal (null if no goal)
 * @property stalledDeals - Count of deals stuck in same stage for 7+ days
 * @property activeDeals - Total count of active (not won/lost) deals
 */
export const pipelinePulseSchema = z.object({
  closingThisMonth: z.number(),
  monthlyGoal: z.number().nullable(),
  goalProgress: z.number().nullable(),
  stalledDeals: z.number(),
  activeDeals: z.number(),
})

/**
 * Dashboard V2 Response - the full response structure
 *
 * Complete response for GET /dashboard/v2.
 *
 * @property greeting - Personalized greeting with user name and time of day
 * @property summary - Quick counts for header display
 * @property actionItems - Array of unified action items (sorted by urgency)
 * @property pipelinePulse - Pipeline summary stats, or null if no pipeline
 */
export const dashboardV2ResponseSchema = z.object({
  greeting: z.object({
    name: z.string(),
    timeOfDay: z.enum(['morning', 'afternoon', 'evening']),
  }),
  summary: dashboardV2SummarySchema,
  actionItems: z.array(actionItemSchema),
  pipelinePulse: pipelinePulseSchema.nullable(),
})

// Type exports (v2) - derived from Zod schemas
export type ActionItemType = z.infer<typeof actionItemTypeSchema>
export type UrgencyTier = z.infer<typeof urgencyTierSchema>
export type ActionItem = z.infer<typeof actionItemSchema>
export type DashboardV2Summary = z.infer<typeof dashboardV2SummarySchema>
export type PipelinePulse = z.infer<typeof pipelinePulseSchema>
export type DashboardV2Response = z.infer<typeof dashboardV2ResponseSchema>
