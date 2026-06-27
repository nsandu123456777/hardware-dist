/**
 * useTradeInWorkflow Hook
 *
 * Manages trade-in workflow state including:
 * - Current stage determination
 * - Stage completion validation
 * - Field locking based on status and settings
 * - Required field tracking
 */

import { useMemo } from 'react'
import { useTradeInSettings } from '@/hooks/useTradeInSettings'
import { useTradeInMedia } from '@/hooks/api/useTradeInMedia'
import type { TradeIn, TradeInStatus } from '@/types/trade-in'
import type { TradeInSettings, ConditionRatingType } from '@/types/tenant-settings'

/**
 * Workflow stages in order
 */
export const WORKFLOW_STAGES = [
  { id: 'intake', label: 'Intake', number: 1 },
  { id: 'appraisal', label: 'Appraisal', number: 2 },
  { id: 'approval', label: 'Approval', number: 3 },
  { id: 'finance', label: 'Finance', number: 4 },
  { id: 'completion', label: 'Completion', number: 5 },
] as const

export type WorkflowStageId = (typeof WORKFLOW_STAGES)[number]['id']

export interface StageRequirement {
  field: string
  label: string
  met: boolean
  value?: unknown
}

export interface StageInfo {
  id: WorkflowStageId
  label: string
  number: number
  isActive: boolean
  isComplete: boolean
  isLocked: boolean
  lockReason?: string
  requirements: StageRequirement[]
  completedCount: number
  totalCount: number
}

export interface UseTradeInWorkflowReturn {
  /** Current active stage */
  currentStage: WorkflowStageId
  /** Current stage number (1-5) */
  currentStageNumber: number
  /** Progress percentage (0-100) */
  progressPercent: number
  /** All stage information */
  stages: StageInfo[]
  /** Check if a specific field is locked */
  isFieldLocked: (field: string) => boolean
  /** Check if a field is required */
  isFieldRequired: (field: string) => boolean
  /** Get stage info by ID */
  getStage: (stageId: WorkflowStageId) => StageInfo | undefined
  /** Settings being used */
  settings: TradeInSettings
  /** Photo counts */
  photoCount: number
  damagePhotoCount: number
}

/**
 * Maps trade-in status to the active workflow stage
 */
function getActiveStageFromStatus(status: TradeInStatus, hasOutstandingFinance: boolean): WorkflowStageId {
  switch (status) {
    case 'PENDING':
      return 'intake'
    case 'APPRAISED':
      return 'appraisal'
    case 'PENDING_APPROVAL':
      return 'approval'
    case 'APPROVED':
      return hasOutstandingFinance ? 'finance' : 'completion'
    case 'REJECTED':
      return 'approval' // Stay on approval stage when rejected
    case 'COMPLETED':
    case 'CANCELLED':
      return 'completion'
    default:
      return 'intake'
  }
}

/**
 * Determines which fields are locked based on status and settings
 */
function createFieldLockChecker(tradeIn: TradeIn, settings: TradeInSettings) {
  const vehicleFields = ['vin', 'make', 'model', 'variant', 'year', 'registrationNo', 'bodyType', 'engineSize']
  const conditionFields = ['exteriorCondition', 'interiorCondition', 'mechanicalCondition', 'overallCondition']

  return (field: string): boolean => {
    // Lock vehicle details after appraisal if setting enabled
    if (vehicleFields.includes(field) && settings.lockVehicleAfterAppraisal && !['PENDING'].includes(tradeIn.status)) {
      return true
    }

    // Lock condition ratings after approval if setting enabled
    if (
      conditionFields.includes(field) &&
      settings.lockConditionAfterApproval &&
      ['APPROVED', 'COMPLETED'].includes(tradeIn.status)
    ) {
      return true
    }

    // Lock valuation fields after approval
    if (['marketValue', 'offeredValue'].includes(field) && ['APPROVED', 'COMPLETED'].includes(tradeIn.status)) {
      return true
    }

    // Completed/Cancelled trade-ins are fully locked
    if (['COMPLETED', 'CANCELLED'].includes(tradeIn.status)) {
      return true
    }

    return false
  }
}

/**
 * Creates a function to check if a field is required
 */
function createFieldRequiredChecker(settings: TradeInSettings) {
  const alwaysRequired = ['make', 'model', 'year', 'mileage', 'branchId']

  return (field: string): boolean => {
    if (alwaysRequired.includes(field)) {
      return true
    }

    // Condition ratings based on settings
    const conditionField = field.replace('Condition', '') as ConditionRatingType
    if (settings.requiredConditionRatings.includes(conditionField)) {
      return true
    }

    // VIN required before appraisal
    if (field === 'vin' && settings.requireVinBeforeAppraisal) {
      return true
    }

    // Offered value always required for appraisal
    if (field === 'offeredValue') {
      return true
    }

    return false
  }
}

/**
 * Calculate intake stage completion
 */
function getIntakeRequirements(tradeIn: TradeIn): StageRequirement[] {
  return [
    { field: 'make', label: 'Make', met: !!tradeIn.make, value: tradeIn.make },
    { field: 'model', label: 'Model', met: !!tradeIn.model, value: tradeIn.model },
    { field: 'year', label: 'Year', met: !!tradeIn.year, value: tradeIn.year },
    { field: 'mileage', label: 'Mileage', met: tradeIn.mileage > 0, value: tradeIn.mileage },
    { field: 'contacts', label: 'Contact', met: tradeIn.contacts.length > 0 },
    { field: 'branchId', label: 'Branch', met: !!tradeIn.branchId, value: tradeIn.branch?.name },
  ]
}

/**
 * Calculate appraisal stage completion
 */
function getAppraisalRequirements(
  tradeIn: TradeIn,
  settings: TradeInSettings,
  photoCount: number,
  damagePhotoCount: number
): StageRequirement[] {
  const requirements: StageRequirement[] = []

  // Required condition ratings
  for (const rating of settings.requiredConditionRatings) {
    const field = `${rating}Condition` as keyof TradeIn
    const value = tradeIn[field]
    requirements.push({
      field,
      label: `${rating.charAt(0).toUpperCase() + rating.slice(1)} Condition`,
      met: value !== null && value !== undefined,
      value,
    })
  }

  // VIN if required
  if (settings.requireVinBeforeAppraisal) {
    requirements.push({
      field: 'vin',
      label: 'VIN',
      met: !!tradeIn.vin,
      value: tradeIn.vin,
    })
  }

  // Offered value
  requirements.push({
    field: 'offeredValue',
    label: 'Offered Value',
    met: tradeIn.offeredValue !== null && tradeIn.offeredValue !== undefined,
    value: tradeIn.offeredValue,
  })

  // Photo requirements
  if (settings.minPhotosRequired > 0) {
    requirements.push({
      field: 'photos',
      label: `Photos (${photoCount}/${settings.minPhotosRequired})`,
      met: photoCount >= settings.minPhotosRequired,
      value: photoCount,
    })
  }

  // Damage photos if required
  if (settings.requireDamagePhotos && tradeIn.hasDamage) {
    requirements.push({
      field: 'damagePhotos',
      label: 'Damage Photos',
      met: damagePhotoCount > 0,
      value: damagePhotoCount,
    })
  }

  // Damage description if has damage
  if (tradeIn.hasDamage) {
    requirements.push({
      field: 'damageDescription',
      label: 'Damage Description',
      met: !!tradeIn.damageDescription,
      value: tradeIn.damageDescription,
    })
  }

  return requirements
}

/**
 * Calculate approval stage requirements
 */
function getApprovalRequirements(tradeIn: TradeIn): StageRequirement[] {
  const requirements: StageRequirement[] = []

  if (tradeIn.status === 'PENDING_APPROVAL') {
    requirements.push({
      field: 'approval',
      label: 'Manager Approval',
      met: false,
    })
  } else if (tradeIn.status === 'APPROVED') {
    requirements.push({
      field: 'approval',
      label: 'Manager Approval',
      met: true,
    })
    requirements.push({
      field: 'acceptedValue',
      label: 'Accepted Value',
      met: tradeIn.acceptedValue !== null,
      value: tradeIn.acceptedValue,
    })
  } else if (tradeIn.status === 'REJECTED') {
    requirements.push({
      field: 'approval',
      label: 'Rejected - Needs Review',
      met: false,
    })
  }

  return requirements
}

/**
 * Calculate finance stage requirements
 */
function getFinanceRequirements(tradeIn: TradeIn, settings: TradeInSettings): StageRequirement[] {
  const requirements: StageRequirement[] = []

  if (!tradeIn.hasOutstandingFinance) {
    return [{ field: 'finance', label: 'No Finance', met: true }]
  }

  requirements.push({
    field: 'lienHolderName',
    label: 'Lien Holder',
    met: !!tradeIn.lienHolderName,
    value: tradeIn.lienHolderName,
  })

  requirements.push({
    field: 'outstandingFinanceAmount',
    label: 'Outstanding Amount',
    met: tradeIn.outstandingFinanceAmount !== null,
    value: tradeIn.outstandingFinanceAmount,
  })

  if (settings.requireFinanceClearance) {
    requirements.push({
      field: 'clearanceStatus',
      label: 'Finance Clearance',
      met: tradeIn.clearanceStatus === 'CLEARED',
      value: tradeIn.clearanceStatus,
    })
  }

  return requirements
}

/**
 * Calculate completion stage requirements
 */
function getCompletionRequirements(tradeIn: TradeIn): StageRequirement[] {
  const requirements: StageRequirement[] = []

  if (tradeIn.status === 'COMPLETED') {
    requirements.push({
      field: 'status',
      label: 'Completed',
      met: true,
    })
  } else if (tradeIn.convertedVehicleId) {
    requirements.push({
      field: 'convertedVehicleId',
      label: 'Converted to Inventory',
      met: true,
      value: tradeIn.convertedVehicle?.stockNumber,
    })
  } else {
    requirements.push({
      field: 'disposition',
      label: 'Final Disposition',
      met: false,
    })
  }

  return requirements
}

/**
 * Hook for managing trade-in workflow state
 */
export function useTradeInWorkflow(tradeIn: TradeIn): UseTradeInWorkflowReturn {
  const { settings } = useTradeInSettings()
  const { data: mediaItems = [] } = useTradeInMedia(tradeIn.id)

  // Calculate photo counts
  const photoCount = useMemo(() => mediaItems.filter((m) => m.type === 'PHOTO').length, [mediaItems])

  const damagePhotoCount = useMemo(() => mediaItems.filter((m) => m.category === 'damage').length, [mediaItems])

  // Determine current stage from status
  const currentStage = useMemo(
    () => getActiveStageFromStatus(tradeIn.status, tradeIn.hasOutstandingFinance),
    [tradeIn.status, tradeIn.hasOutstandingFinance]
  )

  const currentStageNumber = useMemo(() => {
    const stage = WORKFLOW_STAGES.find((s) => s.id === currentStage)
    return stage?.number ?? 1
  }, [currentStage])

  // Create field checkers
  const isFieldLocked = useMemo(() => createFieldLockChecker(tradeIn, settings), [tradeIn, settings])

  const isFieldRequired = useMemo(() => createFieldRequiredChecker(settings), [settings])

  // Build stage information
  const stages = useMemo((): StageInfo[] => {
    const intakeReqs = getIntakeRequirements(tradeIn)
    const appraisalReqs = getAppraisalRequirements(tradeIn, settings, photoCount, damagePhotoCount)
    const approvalReqs = getApprovalRequirements(tradeIn)
    const financeReqs = getFinanceRequirements(tradeIn, settings)
    const completionReqs = getCompletionRequirements(tradeIn)

    const stageReqs: Record<WorkflowStageId, StageRequirement[]> = {
      intake: intakeReqs,
      appraisal: appraisalReqs,
      approval: approvalReqs,
      finance: financeReqs,
      completion: completionReqs,
    }

    return WORKFLOW_STAGES.map((stage) => {
      const reqs = stageReqs[stage.id]
      const completedCount = reqs.filter((r) => r.met).length
      const totalCount = reqs.length
      const isComplete = totalCount > 0 && completedCount === totalCount

      // Determine if stage is locked
      let isLocked = false
      let lockReason: string | undefined

      if (stage.number > currentStageNumber + 1) {
        isLocked = true
        lockReason = `Complete ${WORKFLOW_STAGES[stage.number - 2]?.label} first`
      } else if (stage.id === 'approval' && currentStageNumber < 2) {
        isLocked = true
        lockReason = 'Complete appraisal first'
      } else if (stage.id === 'finance' && !['APPROVED', 'COMPLETED'].includes(tradeIn.status)) {
        isLocked = true
        lockReason = 'Approval required first'
      } else if (stage.id === 'completion' && !['APPROVED', 'COMPLETED'].includes(tradeIn.status)) {
        isLocked = true
        lockReason = 'Approval required first'
      }

      return {
        id: stage.id,
        label: stage.label,
        number: stage.number,
        isActive: stage.id === currentStage,
        isComplete,
        isLocked,
        lockReason,
        requirements: reqs,
        completedCount,
        totalCount,
      }
    })
  }, [tradeIn, settings, photoCount, damagePhotoCount, currentStage, currentStageNumber])

  // Calculate progress percentage
  const progressPercent = useMemo(() => {
    const totalReqs = stages.reduce((sum, s) => sum + s.totalCount, 0)
    const completedReqs = stages.reduce((sum, s) => sum + s.completedCount, 0)
    return totalReqs > 0 ? Math.round((completedReqs / totalReqs) * 100) : 0
  }, [stages])

  const getStage = (stageId: WorkflowStageId) => stages.find((s) => s.id === stageId)

  return {
    currentStage,
    currentStageNumber,
    progressPercent,
    stages,
    isFieldLocked,
    isFieldRequired,
    getStage,
    settings,
    photoCount,
    damagePhotoCount,
  }
}
