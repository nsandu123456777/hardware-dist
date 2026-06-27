export interface DayHours {
  open: string // "09:00"
  close: string // "17:00"
  closed?: boolean
}

export interface BusinessHours {
  monday?: DayHours
  tuesday?: DayHours
  wednesday?: DayHours
  thursday?: DayHours
  friday?: DayHours
  saturday?: DayHours
  sunday?: DayHours
}

export interface Branch {
  id: string
  tenantId: string
  name: string
  code: string
  description: string | null
  address: string | null
  city: string | null
  province: string | null
  postalCode: string | null
  country: string | null
  latitude: number | null
  longitude: number | null
  phone: string | null
  email: string | null
  supportEmail: string | null
  billingEmail: string | null
  brands: string[]
  businessHours: BusinessHours | null
  timezone: string | null
  managerId: string | null
  manager: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  isActive: boolean
  settings: Record<string, unknown>
  staffCount?: number

  // Audit fields
  createdBy: string
  updatedBy: string | null
  deletedAt: string | null

  createdAt: string
  updatedAt: string
}

// System-defined automotive departments
export interface AutomotiveDepartment {
  id: string
  code: string
  name: string
  description: string | null
  order: number
  positions: AutomotivePosition[]
}

// System-defined automotive positions (job titles)
export interface AutomotivePosition {
  id: string
  code: string
  name: string
  description: string | null
  level: number // 0=staff, 1=senior, 2=manager, 3=director
  order: number
  department?: {
    id: string
    code: string
    name: string
  }
}

export interface BranchStaff {
  id: string
  branchId: string
  userId: string
  isPrimary: boolean
  positionId: string
  position: {
    id: string
    code: string
    name: string
    level: number
    department: {
      id: string
      code: string
      name: string
    }
  }
  startDate: string
  endDate: string | null
  assignedBy: string
  createdAt: string
  updatedAt: string
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    avatar: string | null
  }
  branch?: {
    id: string
    name: string
    code: string
  }
  assignedByUser?: {
    id: string
    firstName: string
    lastName: string
  }
}

export interface UserBranch {
  id: string
  branchId: string
  isPrimary: boolean
  positionId: string
  position: {
    id: string
    code: string
    name: string
    level: number
    department: {
      id: string
      code: string
      name: string
    }
  }
  branch: {
    id: string
    name: string
    code: string
    city: string | null
    isActive: boolean
  }
}

export interface CreateBranchInput {
  name: string
  code: string
  description?: string | null
  address?: string | null
  city?: string | null
  province?: string | null
  postalCode?: string | null
  country?: string
  phone?: string | null
  email?: string | null
  supportEmail?: string | null
  billingEmail?: string | null
  brands?: string[]
  managerId?: string | null
  isActive?: boolean
}

export interface UpdateBranchInput extends Partial<CreateBranchInput> {
  businessHours?: BusinessHours
  settings?: Record<string, unknown>
  timezone?: string
}

export interface BranchListParams {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
  city?: string
  sortBy?: 'name' | 'code' | 'city' | 'createdAt'
  sortOrder?: 'asc' | 'desc'
}
