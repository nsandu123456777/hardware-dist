/**
 * Tenant Settings Types
 *
 * Type definitions for tenant-level configuration stored in Tenant.settings JSON field.
 * These settings control dealership-specific workflow behavior.
 */

/**
 * Condition rating types for vehicle appraisal
 */
export type ConditionRatingType = 'exterior' | 'interior' | 'mechanical' | 'overall'

/**
 * Trade-in workflow settings
 *
 * Stored in Tenant.settings.tradeIn
 */
export interface TradeInSettings {
  // Photo Requirements
  minPhotosRequired: number
  requireDamagePhotos: boolean

  // Appraisal Requirements
  requireAllConditionRatings: boolean
  requireVinBeforeAppraisal: boolean
  requiredConditionRatings: ConditionRatingType[]

  // Approval Workflow
  approvalThreshold: number | null
  requireManagerApproval: boolean

  // SA Compliance
  requireRoadworthy: boolean
  roadworthyValidityDays: number
  enforceNatisDeadline: boolean
  requireFinanceClearance: boolean

  // Field Locking
  lockVehicleAfterAppraisal: boolean
  lockConditionAfterApproval: boolean
}

/**
 * Default trade-in settings for new tenants or when settings are not configured
 */
export const DEFAULT_TRADE_IN_SETTINGS: TradeInSettings = {
  // Photo Requirements
  minPhotosRequired: 4,
  requireDamagePhotos: true,

  // Appraisal Requirements
  requireAllConditionRatings: true,
  requireVinBeforeAppraisal: true,
  requiredConditionRatings: ['exterior', 'interior', 'mechanical', 'overall'],

  // Approval Workflow
  approvalThreshold: 150000, // R150,000
  requireManagerApproval: true,

  // SA Compliance
  requireRoadworthy: true,
  roadworthyValidityDays: 60,
  enforceNatisDeadline: true,
  requireFinanceClearance: true,

  // Field Locking
  lockVehicleAfterAppraisal: true,
  lockConditionAfterApproval: true,
}

/**
 * Extended tenant settings structure
 *
 * This type extends the base tenant settings to include typed sub-objects.
 * The backend stores this as JSON in the Tenant.settings field.
 */
export interface TenantSettingsData {
  tradeIn?: Partial<TradeInSettings>
  // Future settings can be added here:
  // vehicles?: VehicleSettings
  // deals?: DealSettings
}
