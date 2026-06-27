// Shooting range domain types — Phase R.5.
//
// Mirrors backend/src/modules/shooting-ranges/shooting-ranges.schema.ts.

export interface ShootingRange {
  id: string
  tenantId: string
  name: string
  contactEmail: string
  contactPhone: string | null
  capacity: number
  active: boolean
  notes: string | null
  lastAssignedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ShootingRangeWithStats extends ShootingRange {
  stats: {
    totalGroupsAssigned: number
    upcomingGroups: number
  }
}

export interface ShootingRangeListParams {
  page?: number
  limit?: number
  active?: boolean
  sortBy?: 'name' | 'lastAssignedAt' | 'createdAt'
  sortOrder?: 'asc' | 'desc'
}

export interface CreateShootingRangeInput {
  name: string
  contactEmail: string
  contactPhone?: string | null
  capacity?: number
  notes?: string | null
  active?: boolean
}

export type UpdateShootingRangeInput = Partial<CreateShootingRangeInput>

export interface ShootingRangeThreadMessage {
  id: string
  direction: 'inbound' | 'outbound'
  content: string
  createdAt: string
  templateKey: string | null
  parsedDates: string[] | null
  subject: string | null
}

export interface ShootingRangeThread {
  groupId: string
  groupNumber: number
  groupStatus: string
  conversationId: string | null
  conversationSubject: string | null
  conversationLastMessageAt: string | null
  messages: ShootingRangeThreadMessage[]
}

export interface ShootingRangeUpcomingBooking {
  id: string
  groupNumber: number
  status: string
  selectedDate: string | null
  proposedDates: string[] | null
  memberCount: number
}

export interface ShootingRangeThreadsResponse {
  range: ShootingRange
  threads: ShootingRangeThread[]
  upcomingBookings: ShootingRangeUpcomingBooking[]
}
