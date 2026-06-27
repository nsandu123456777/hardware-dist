/**
 * Trade-In Auto-Progression Logic
 *
 * Handles automatic status transitions based on requirements completion.
 * Status transitions:
 * - PENDING → PENDING_APPROVAL (when all appraisal requirements met)
 * - PENDING → APPROVED (when requirements met AND below approval threshold)
 */

import { prisma } from '../../../config/index.js'

// Types for auto-progression
export interface TradeInSettings {
  minPhotosRequired: number
  requireDamagePhotos: boolean
  requireAllConditionRatings: boolean
  requireVinBeforeAppraisal: boolean
  requiredConditionRatings: ('exterior' | 'interior' | 'mechanical' | 'overall')[]
  approvalThreshold: number | null
}

export const DEFAULT_TRADE_IN_SETTINGS: TradeInSettings = {
  minPhotosRequired: 6,
  requireDamagePhotos: true,
  requireAllConditionRatings: true,
  requireVinBeforeAppraisal: true,
  requiredConditionRatings: ['exterior', 'interior', 'mechanical', 'overall'],
  approvalThreshold: 150000, // R150,000
}

export interface AutoProgressionResult {
  shouldProgress: boolean
  newStatus: string | null
  reason?: string
}

/**
 * Get trade-in settings from tenant
 */
export async function getTradeInSettings(tenantId: string): Promise<TradeInSettings> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true },
  })

  const settings = tenant?.settings as Record<string, unknown> | null
  const tradeIn = settings?.tradeIn as Partial<TradeInSettings> | undefined

  return {
    ...DEFAULT_TRADE_IN_SETTINGS,
    ...tradeIn,
  }
}

/**
 * Check if trade-in meets requirements for auto-progression
 */
export async function checkTradeInAutoProgression(tradeIn: any, tenantId: string): Promise<AutoProgressionResult> {
  const settings = await getTradeInSettings(tenantId)

  // Only check progression for PENDING status
  if (tradeIn.status !== 'PENDING') {
    return { shouldProgress: false, newStatus: null }
  }

  // Get photo count
  const photoCount = await prisma.tradeInMediaItem.count({
    where: {
      tradeInId: tradeIn.id,
      deletedAt: null,
      type: 'PHOTO',
    },
  })

  // Get damage photo count (category = 'damage')
  const damagePhotoCount = await prisma.tradeInMediaItem.count({
    where: {
      tradeInId: tradeIn.id,
      deletedAt: null,
      type: 'PHOTO',
      category: 'damage',
    },
  })

  // Get contact count
  const contactCount = await prisma.tradeInContact.count({
    where: { tradeInId: tradeIn.id },
  })

  // Check intake requirements
  if (!tradeIn.make || !tradeIn.model || !tradeIn.year) {
    return { shouldProgress: false, newStatus: null, reason: 'Missing vehicle details' }
  }
  if (!tradeIn.mileage || tradeIn.mileage <= 0) {
    return { shouldProgress: false, newStatus: null, reason: 'Missing mileage' }
  }
  if (!tradeIn.branchId) {
    return { shouldProgress: false, newStatus: null, reason: 'Missing branch' }
  }
  if (contactCount === 0) {
    return { shouldProgress: false, newStatus: null, reason: 'Missing contact' }
  }

  // Check appraisal requirements
  if (settings.requireVinBeforeAppraisal && !tradeIn.vin) {
    return { shouldProgress: false, newStatus: null, reason: 'Missing VIN' }
  }

  if (tradeIn.offeredValue === null || tradeIn.offeredValue === undefined) {
    return { shouldProgress: false, newStatus: null, reason: 'Missing offered value' }
  }

  // Check condition ratings
  for (const rating of settings.requiredConditionRatings) {
    const field = `${rating}Condition`
    if (tradeIn[field] === null || tradeIn[field] === undefined) {
      return { shouldProgress: false, newStatus: null, reason: `Missing ${rating} condition` }
    }
  }

  // Check photo requirements
  if (photoCount < settings.minPhotosRequired) {
    return {
      shouldProgress: false,
      newStatus: null,
      reason: `Need ${settings.minPhotosRequired} photos, have ${photoCount}`,
    }
  }

  // Check damage requirements
  if (tradeIn.hasDamage) {
    if (!tradeIn.damageDescription) {
      return { shouldProgress: false, newStatus: null, reason: 'Missing damage description' }
    }
    if (settings.requireDamagePhotos && damagePhotoCount === 0) {
      return { shouldProgress: false, newStatus: null, reason: 'Missing damage photos' }
    }
  }

  // All requirements met - determine target status
  // If below approval threshold, go straight to APPROVED
  // Otherwise go to PENDING_APPROVAL
  if (settings.approvalThreshold !== null && tradeIn.offeredValue < settings.approvalThreshold) {
    return {
      shouldProgress: true,
      newStatus: 'APPROVED',
      reason: `Auto-approved (below R${settings.approvalThreshold.toLocaleString()} threshold)`,
    }
  }

  return {
    shouldProgress: true,
    newStatus: 'PENDING_APPROVAL',
    reason: 'All appraisal requirements complete',
  }
}

/**
 * Execute auto-progression if requirements are met
 * Returns the updated trade-in if progression happened, null otherwise
 */
export async function executeAutoProgression(
  tradeInId: string,
  tenantId: string,
  userId: string
): Promise<{ progressed: boolean; newStatus: string | null; reason: string | null; tradeIn: any }> {
  // Get trade-in
  const tradeIn = await prisma.tradeIn.findFirst({
    where: { id: tradeInId, tenantId, deletedAt: null },
  })

  if (!tradeIn) {
    return { progressed: false, newStatus: null, reason: 'Trade-in not found', tradeIn: null }
  }

  const progression = await checkTradeInAutoProgression(tradeIn, tenantId)

  if (!progression.shouldProgress || !progression.newStatus) {
    return { progressed: false, newStatus: null, reason: progression.reason || null, tradeIn }
  }

  // Execute the progression
  const statusUpdateData: any = { status: progression.newStatus }

  // If progressing to APPROVED or PENDING_APPROVAL, set appraisal timestamp
  if (['APPROVED', 'PENDING_APPROVAL'].includes(progression.newStatus)) {
    statusUpdateData.appraisedAt = new Date()
    statusUpdateData.appraisedBy = userId
  }

  // Add note about auto-progression
  statusUpdateData.internalNotes = tradeIn.internalNotes
    ? `${tradeIn.internalNotes}\n[${new Date().toISOString()}] Auto-progressed: ${progression.reason}`
    : `[${new Date().toISOString()}] Auto-progressed: ${progression.reason}`

  const updated = await prisma.tradeIn.update({
    where: { id: tradeInId },
    data: statusUpdateData,
  })

  return {
    progressed: true,
    newStatus: progression.newStatus,
    reason: progression.reason || null,
    tradeIn: updated,
  }
}
