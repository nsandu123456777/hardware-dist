export type FirearmStatus = 'in_stock' | 'allocated' | 'in_service' | 'decommissioned'

export interface FirearmAllocation {
  id: string
  firearmId: string
  contractorAssignmentId: string
  dealId: string
  dealName: string | null
  contractorId: string
  contractorName: string | null
  // Holder identity for the permit record: SA ID / person number + PSIRA reg number.
  contractorIdNumber: string | null
  contractorPsiraNumber: string | null
  startAt: string
  endAt: string
  isOverride: boolean
  overrideReason: string | null
  returnedAt: string | null
  active: boolean
  createdAt: string
}

export interface FirearmServiceEvent {
  id: string
  firearmId: string
  description: string
  recordedByUserId: string
  recordedByName: string | null
  recordedAt: string
}

export interface Firearm {
  id: string
  make: string
  model: string
  serialNumber: string
  calibre: string
  licenceNumber: string
  licenceHolder: string
  licenceExpiryAt: string
  status: FirearmStatus
  storageLocation: string
  notes: string | null
  createdAt: string
  updatedAt: string
  currentHolderName: string | null
  currentDealId: string | null
}

export interface FirearmDetail extends Firearm {
  allocations: FirearmAllocation[]
  serviceEvents: FirearmServiceEvent[]
  currentAllocation: FirearmAllocation | null
}

export interface CreateFirearmData {
  make: string
  model: string
  serialNumber: string
  calibre: string
  licenceNumber: string
  licenceHolder: string
  licenceExpiryAt: string
  status?: FirearmStatus
  storageLocation: string
  notes?: string | null
}

export type UpdateFirearmData = Partial<CreateFirearmData>

export interface FirearmListParams {
  status?: FirearmStatus
  search?: string
  page?: number
  limit?: number
}

export const FIREARM_STATUS_CONFIG: Record<FirearmStatus, { label: string; color: string; bgColor: string }> = {
  in_stock: { label: 'In Safe', color: 'text-green-700 dark:text-green-400', bgColor: 'bg-green-100 dark:bg-green-900/30' },
  allocated: { label: 'Out of Safe', color: 'text-blue-700 dark:text-blue-400', bgColor: 'bg-blue-100 dark:bg-blue-900/30' },
  in_service: {
    label: 'In Service',
    color: 'text-amber-700 dark:text-amber-400',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
  },
  decommissioned: {
    label: 'Decommissioned',
    color: 'text-muted-foreground',
    bgColor: 'bg-muted',
  },
}
