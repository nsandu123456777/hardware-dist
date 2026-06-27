import { z } from 'zod'

// Mirror the Prisma enums in zod.
export const contractorRoleSchema = z.enum([
  'armed_guard',
  'unarmed_guard',
  'close_protection',
  'tactical',
  'driver',
  'escort',
])
export type ContractorRoleValue = z.infer<typeof contractorRoleSchema>

export const assignmentStatusSchema = z.enum(['assigned', 'confirmed', 'on_site', 'completed', 'cancelled'])
export type AssignmentStatusValue = z.infer<typeof assignmentStatusSchema>

// Valid status transitions. Keys are current status; values are allowed next states.
// `completed` and `cancelled` are terminal.
export const ASSIGNMENT_TRANSITIONS: Record<AssignmentStatusValue, AssignmentStatusValue[]> = {
  assigned: ['confirmed', 'cancelled'],
  confirmed: ['on_site', 'cancelled'],
  on_site: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

// Accept ISO-8601 datetime strings; service converts to Date.
const dateString = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Must be a valid ISO-8601 datetime' })

export const createAssignmentSchema = z
  .object({
    contractorId: z.string().uuid(), // ContractorProfile.id (not Contact.id)
    role: contractorRoleSchema,
    startAt: dateString,
    endAt: dateString,
    notes: z.string().max(2000).optional().nullable(),
    /** Operator-supplied reason for overriding a detected conflict. When
     * present, the assignment is created with is_override=true even if a
     * conflict exists. Phase 8.1. */
    overrideReason: z.string().min(1).max(2000).optional(),
    /** Links to a specific slot when the deal's staffing requirement uses
     * slot-level detail (DealStaffingRequirement.slotDetails). */
    slotIndex: z.number().int().min(0).optional(),
  })
  .refine((d) => Date.parse(d.startAt) < Date.parse(d.endAt), {
    message: 'startAt must be before endAt',
    path: ['endAt'],
  })
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>

export const updateAssignmentSchema = z
  .object({
    role: contractorRoleSchema.optional(),
    startAt: dateString.optional(),
    endAt: dateString.optional(),
    status: assignmentStatusSchema.optional(),
    notes: z.string().max(2000).optional().nullable(),
    /** Required when an update would introduce a conflict; allows operator
     * to acknowledge and persist the override. Phase 8.1. */
    overrideReason: z.string().min(1).max(2000).optional(),
    slotIndex: z.number().int().min(0).optional().nullable(),
  })
  .refine(
    (d) => {
      if (d.startAt && d.endAt) return Date.parse(d.startAt) < Date.parse(d.endAt)
      return true
    },
    { message: 'startAt must be before endAt', path: ['endAt'] }
  )
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>

export const availabilityQuerySchema = z.object({
  from: dateString,
  to: dateString,
  excludeAssignmentId: z.string().uuid().optional(),
})
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>

export const calendarQuerySchema = z.object({
  from: dateString,
  to: dateString,
  /** Filter by Deal.branchId (security ops are scoped per site). */
  branchId: z.string().uuid().optional(),
  /** Filter by Deal.stageId (e.g. only show In Progress). */
  stageId: z.string().uuid().optional(),
  /** Filter to a single contractor's assignments (ContractorProfile.id). */
  contractorId: z.string().uuid().optional(),
})
export type CalendarQuery = z.infer<typeof calendarQuerySchema>

export const calendarSummaryQuerySchema = calendarQuerySchema
export type CalendarSummaryQuery = z.infer<typeof calendarSummaryQuerySchema>

// Lightweight contractor and deal previews embedded on assignment responses
// so the frontend doesn't need an extra query per row.
export interface AssignmentContractorPreview {
  id: string // ContractorProfile.id
  contactId: string
  firstName: string
  lastName: string
  psiraGrade: 'A' | 'B' | 'C' | 'D' | 'E' | null
  active: boolean
}

export interface AssignmentDealPreview {
  id: string
  name: string
  stageId: string
  stageName: string
  /** Convenience colour from the pipeline stage — frontend uses it for bar colour. */
  stageColor: string | null
  /** Deal.branchId — null when the deal isn't site-scoped. */
  branchId: string | null
  branchName: string | null
}

// Aggregate counts for the calendar summary strip.
//
// Phase 8.4 split the previous `overlappingPairsCount` into two metrics
// because the operator question changed from "are there any overlaps?" to
// "which overlaps were deliberate vs which need investigation?".
export interface CalendarSummary {
  from: string
  to: string
  totalAssignments: number
  totalContractorsDeployed: number
  totalJobs: number
  /** Count of active assignments in the visible range where isOverride=true.
   * These are deliberate double-bookings made with operator reason. */
  overrideCount: number
  /** Count of unordered (contractorId, pair) where two active assignments
   * overlap on time AND NEITHER side is marked as an override. After
   * Phase 8.3 the form prevents creating these, so any non-zero value is
   * either legacy demo data or a bug worth investigating. */
  unexpectedOverlapCount: number
}

export interface AssignmentResponse {
  id: string
  tenantId: string
  dealId: string
  contractorId: string // ContractorProfile.id
  role: ContractorRoleValue
  startAt: string
  endAt: string
  status: AssignmentStatusValue
  notes: string | null
  isOverride: boolean
  overrideReason: string | null
  slotIndex: number | null
  createdAt: string
  updatedAt: string
  contractor: AssignmentContractorPreview | null
  deal: AssignmentDealPreview | null
  // R.12 — the firearm currently allocated to this assignment, if any
  firearm: AssignmentFirearmPreview | null
}

export interface AssignmentFirearmPreview {
  allocationId: string
  firearmId: string
  make: string
  model: string
  serialNumber: string
  isOverride: boolean
}
