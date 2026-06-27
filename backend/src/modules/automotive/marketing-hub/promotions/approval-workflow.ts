/**
 * Approval Workflow State Machine
 * Manages promotion approval flow and status transitions
 */

import type { PromotionStatus } from './promotion.schema.js'

/**
 * Valid status transitions map
 */
export const VALID_TRANSITIONS: Record<PromotionStatus, PromotionStatus[]> = {
  draft: ['pending_approval', 'active'], // Can skip approval if auto-approve
  pending_approval: ['approved', 'rejected', 'draft'], // Can go back to draft
  approved: ['active', 'draft'], // Approved can be activated or sent back
  active: ['paused', 'expired'],
  paused: ['active', 'expired'],
  expired: [], // Terminal state
  rejected: ['draft'], // Can revise and resubmit
}

/**
 * Check if a status transition is valid
 */
export function canTransitionTo(currentStatus: PromotionStatus, newStatus: PromotionStatus): boolean {
  const allowedTransitions = VALID_TRANSITIONS[currentStatus]
  return allowedTransitions.includes(newStatus)
}

/**
 * Get next available status options
 */
export function getAvailableTransitions(currentStatus: PromotionStatus): PromotionStatus[] {
  return VALID_TRANSITIONS[currentStatus] || []
}

/**
 * Validate status transition with reason
 */
export function validateTransition(
  currentStatus: PromotionStatus,
  newStatus: PromotionStatus
): { valid: boolean; error?: string } {
  if (currentStatus === newStatus) {
    return { valid: false, error: 'Cannot transition to same status' }
  }

  if (!canTransitionTo(currentStatus, newStatus)) {
    return {
      valid: false,
      error: `Cannot transition from ${currentStatus} to ${newStatus}. Allowed: ${VALID_TRANSITIONS[currentStatus].join(', ')}`,
    }
  }

  return { valid: true }
}

/**
 * Determine automatic status transitions based on dates
 */
export function getAutomaticStatus(
  currentStatus: PromotionStatus,
  validFrom: Date,
  validUntil: Date,
  now: Date = new Date()
): PromotionStatus | null {
  // Auto-expire if past valid until date
  if (now > validUntil && (currentStatus === 'active' || currentStatus === 'paused')) {
    return 'expired'
  }

  // Don't auto-activate unless explicitly triggered
  // (keeps control with user/approval process)

  return null // No automatic transition
}

/**
 * Check if promotion can be submitted for approval
 */
export function canSubmitForApproval(
  status: PromotionStatus,
  validFrom: Date,
  validUntil: Date
): { canSubmit: boolean; reasons: string[] } {
  const reasons: string[] = []

  if (status !== 'draft') {
    reasons.push('Promotion must be in draft status')
  }

  if (validUntil < new Date()) {
    reasons.push('Promotion end date is in the past')
  }

  if (validFrom >= validUntil) {
    reasons.push('Start date must be before end date')
  }

  return {
    canSubmit: reasons.length === 0,
    reasons,
  }
}

/**
 * Check if promotion can be activated
 */
export function canActivate(
  status: PromotionStatus,
  isApproved: boolean,
  validFrom: Date,
  validUntil: Date,
  requiresApproval: boolean
): { canActivate: boolean; reasons: string[] } {
  const reasons: string[] = []

  if (requiresApproval && !isApproved && status !== 'approved') {
    reasons.push('Promotion requires approval before activation')
  }

  if (!canTransitionTo(status, 'active')) {
    reasons.push(`Cannot activate from ${status} status`)
  }

  if (validUntil < new Date()) {
    reasons.push('Promotion has expired')
  }

  return {
    canActivate: reasons.length === 0,
    reasons,
  }
}

/**
 * Check if promotion can be paused
 */
export function canPause(status: PromotionStatus): { canPause: boolean; reasons: string[] } {
  const reasons: string[] = []

  if (status !== 'active') {
    reasons.push('Only active promotions can be paused')
  }

  return {
    canPause: reasons.length === 0,
    reasons,
  }
}

/**
 * Check if promotion can be resumed
 */
export function canResume(status: PromotionStatus, validUntil: Date): { canResume: boolean; reasons: string[] } {
  const reasons: string[] = []

  if (status !== 'paused') {
    reasons.push('Only paused promotions can be resumed')
  }

  if (validUntil < new Date()) {
    reasons.push('Promotion has expired')
  }

  return {
    canResume: reasons.length === 0,
    reasons,
  }
}

/**
 * Get workflow stage description for UI
 */
export function getWorkflowStage(status: PromotionStatus): {
  stage: string
  description: string
  color: 'gray' | 'blue' | 'green' | 'yellow' | 'red'
} {
  const stages: Record<
    PromotionStatus,
    {
      stage: string
      description: string
      color: 'gray' | 'blue' | 'green' | 'yellow' | 'red'
    }
  > = {
    draft: {
      stage: 'Draft',
      description: 'Promotion is being created or edited',
      color: 'gray',
    },
    pending_approval: {
      stage: 'Pending Approval',
      description: 'Awaiting review and approval',
      color: 'blue',
    },
    approved: {
      stage: 'Approved',
      description: 'Ready to be activated',
      color: 'green',
    },
    active: {
      stage: 'Active',
      description: 'Currently running and available to customers',
      color: 'green',
    },
    paused: {
      stage: 'Paused',
      description: 'Temporarily suspended',
      color: 'yellow',
    },
    expired: {
      stage: 'Expired',
      description: 'Promotion period has ended',
      color: 'gray',
    },
    rejected: {
      stage: 'Rejected',
      description: 'Approval denied - requires revision',
      color: 'red',
    },
  }

  return stages[status]
}

/**
 * Get required permissions for status transition
 */
export function getRequiredPermission(
  currentStatus: PromotionStatus,
  newStatus: PromotionStatus
): 'edit' | 'approve' | 'manage' | null {
  // Approval/rejection requires approve permission
  if (currentStatus === 'pending_approval' && (newStatus === 'approved' || newStatus === 'rejected')) {
    return 'approve'
  }

  // Activation from approved requires manage permission
  if (currentStatus === 'approved' && newStatus === 'active') {
    return 'manage'
  }

  // Pause/resume requires manage permission
  if (
    (currentStatus === 'active' && newStatus === 'paused') ||
    (currentStatus === 'paused' && newStatus === 'active')
  ) {
    return 'manage'
  }

  // Draft changes require edit permission
  if (currentStatus === 'draft' || newStatus === 'draft') {
    return 'edit'
  }

  return 'manage' // Default to manage for other transitions
}
