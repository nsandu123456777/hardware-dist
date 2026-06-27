// Phase 8.3 — job creation request shape.
//
// One atomic call from the multi-step form. The schema mirrors the form
// structure: client (existing or inline) + job details (Step 1) + staffing
// assignments (Step 2). The service decides the initial stage based on whether
// every personnel slot is filled.

import { z } from 'zod'
import { contractorRoleSchema } from '../security-assignments/security-assignments.schema.js'

const dateString = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), { message: 'Must be a valid ISO-8601 datetime' })

const inlineClientSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).optional().nullable(),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
})

const personnelRequirementSchema = z.object({
  role: contractorRoleSchema,
  count: z.number().int().min(1).max(50),
})

const jobAssignmentSchema = z.object({
  role: contractorRoleSchema,
  slotIndex: z.number().int().min(0),
  /** ContractorProfile.id — the public-facing identifier. */
  contractorId: z.string().uuid(),
  /** Required by the backend if the contractor is double-booked for the window. */
  overrideReason: z.string().min(1).max(2000).optional(),
})

export const createJobSchema = z
  .object({
    /** Existing client (Contact.id, contactType='client'). Exactly one of
     * clientContactId or inlineClient must be set. */
    clientContactId: z.string().uuid().optional(),
    /** Inline-create a new client. Mutually exclusive with clientContactId. */
    inlineClient: inlineClientSchema.optional(),
    /** Becomes Deal.name. */
    title: z.string().min(1).max(200),
    /** Free-text site/location. Stored on Deal.customFields.siteLocation
     * so we don't conflate with the Branch FK (branches are corporate
     * locations, not job sites). */
    siteLocation: z.string().min(1).max(500),
    startAt: dateString,
    endAt: dateString,
    /** Per-role personnel counts (Step 1). */
    personnel: z.array(personnelRequirementSchema).min(1),
    /** Optional operator-entered ZAR value. When omitted, the service computes
     * from the rate card using personnel × derived hours. */
    estimatedValue: z.number().min(0).optional().nullable(),
    /** Optional override of derived hours per role row. Index parallels the
     * personnel array. Null/undefined entries fall back to derived hours. */
    hoursOverride: z.array(z.number().int().min(1).max(720).nullable()).optional(),
    notes: z.string().max(4000).optional().nullable(),
    /** Per-slot contractor assignments (Step 2). May be empty (all unassigned)
     * or partial (some slots unassigned). */
    assignments: z.array(jobAssignmentSchema).default([]),
  })
  .refine((d) => (d.clientContactId ? !d.inlineClient : !!d.inlineClient), {
    message: 'Specify exactly one of clientContactId or inlineClient',
    path: ['clientContactId'],
  })
  .refine((d) => Date.parse(d.startAt) < Date.parse(d.endAt), {
    message: 'startAt must be before endAt',
    path: ['endAt'],
  })
  .refine(
    (d) => {
      // Every assignment.slotIndex must be within [0, count-1] for its role,
      // and slot indices must be unique per role.
      for (const req of d.personnel) {
        const forRole = d.assignments.filter((a) => a.role === req.role)
        if (forRole.length > req.count) return false
        const indices = new Set<number>()
        for (const a of forRole) {
          if (a.slotIndex < 0 || a.slotIndex >= req.count) return false
          if (indices.has(a.slotIndex)) return false
          indices.add(a.slotIndex)
        }
      }
      // Every assignment.role must match some personnel.role
      const requiredRoles = new Set(d.personnel.map((p) => p.role))
      for (const a of d.assignments) {
        if (!requiredRoles.has(a.role)) return false
      }
      return true
    },
    {
      message: 'Assignments must reference declared personnel roles with unique slot indices in range',
      path: ['assignments'],
    }
  )
  .refine(
    (d) => !d.hoursOverride || d.hoursOverride.length === d.personnel.length,
    { message: 'hoursOverride length must equal personnel length', path: ['hoursOverride'] }
  )

export type CreateJobInput = z.infer<typeof createJobSchema>

export interface JobCreationConflictDetail {
  contractorProfileId: string
  contractorName: string
  conflicts: { assignmentId: string; dealName: string | null; startAt: string; endAt: string }[]
}

export interface CreateJobResponse {
  dealId: string
  /** Where the deal landed after creation + any synchronous auto-advance. */
  stageId: string
  stageName: string
  staffingRequirementIds: string[]
  assignmentIds: string[]
  /** Total slots declared across personnel rows, and how many were filled. */
  slotsRequired: number
  slotsFilled: number
  /** Server-computed pricing using the active rate card. Useful for the
   * operator to verify what the system recorded. */
  pricing: {
    subtotal: number
    vatAmount: number
    total: number
    currency: 'ZAR'
    lineItems: { description: string; quantity: number; unitPrice: number; taxRate: number }[]
    notes: string[]
  }
}
