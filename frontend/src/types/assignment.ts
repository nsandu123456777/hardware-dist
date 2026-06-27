// Mirrors AssignmentResponse on the backend.

export type ContractorRoleValue =
  | 'armed_guard'
  | 'unarmed_guard'
  | 'close_protection'
  | 'tactical'
  | 'driver'
  | 'escort'

export type AssignmentStatusValue = 'assigned' | 'confirmed' | 'on_site' | 'completed' | 'cancelled'

export const ASSIGNMENT_STATUSES: AssignmentStatusValue[] = [
  'assigned',
  'confirmed',
  'on_site',
  'completed',
  'cancelled',
]

// Valid status transitions — mirrors ASSIGNMENT_TRANSITIONS on the backend.
// Kept in sync for the UI to enable/disable the right status buttons.
export const ASSIGNMENT_TRANSITIONS: Record<AssignmentStatusValue, AssignmentStatusValue[]> = {
  assigned: ['confirmed', 'cancelled'],
  confirmed: ['on_site', 'cancelled'],
  on_site: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
}

export const CONTRACTOR_ROLE_LABELS: Record<ContractorRoleValue, string> = {
  armed_guard: 'Armed guard',
  unarmed_guard: 'Unarmed guard',
  close_protection: 'Close protection',
  tactical: 'Tactical',
  driver: 'Driver',
  escort: 'Escort',
}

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
  stageColor: string | null
  branchId: string | null
  branchName: string | null
}

export interface Assignment {
  id: string
  tenantId: string
  dealId: string
  contractorId: string
  role: ContractorRoleValue
  startAt: string
  endAt: string
  status: AssignmentStatusValue
  notes: string | null
  /** Phase 8.1: this assignment was created knowing it conflicts with another
   * active assignment for the same contractor. operatorReason explains why. */
  isOverride: boolean
  overrideReason: string | null
  /** Phase 8.1: links to a specific slot when the deal's staffing requirement
   * uses slot-level detail (DealStaffingRequirement.slotDetails). */
  slotIndex: number | null
  createdAt: string
  updatedAt: string
  contractor: AssignmentContractorPreview | null
  deal: AssignmentDealPreview | null
  /** R.12: the firearm currently allocated to this assignment, if any. */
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

/** Roles that carry a firearm and therefore support firearm allocation. */
export const ARMED_ROLES: ContractorRoleValue[] = ['armed_guard', 'close_protection', 'tactical']

export interface CreateAssignmentInput {
  contractorId: string
  role: ContractorRoleValue
  startAt: string
  endAt: string
  notes?: string | null
}

export interface UpdateAssignmentInput {
  role?: ContractorRoleValue
  startAt?: string
  endAt?: string
  status?: AssignmentStatusValue
  notes?: string | null
}

export interface AvailabilityResult {
  contractorId: string
  from: string
  to: string
  conflicts: Assignment[]
}

export interface CalendarResult {
  from: string
  to: string
  assignments: Assignment[]
}

export interface CalendarSummary {
  from: string
  to: string
  totalAssignments: number
  totalContractorsDeployed: number
  totalJobs: number
  /** Count of active assignments in the range flagged as deliberate
   * double-bookings (isOverride=true). Operators see these as informational. */
  overrideCount: number
  /** Count of overlapping assignment pairs where NEITHER side is an override.
   * After Phase 8.3 these shouldn't exist for fresh assignments — any non-zero
   * value is legacy data or a bug worth investigating. */
  unexpectedOverlapCount: number
}

export interface CalendarFilters {
  branchId?: string
  stageId?: string
  contractorId?: string
}
