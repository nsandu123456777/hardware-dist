/**
 * F&I Claims Utilities
 *
 * Shared utilities for claim icons, filter options, and helpers.
 * Centralizes logic previously duplicated across FIClaimsV2.tsx and FIClaimDetailV2.tsx.
 */

import {
  Car,
  Shield,
  Home,
  Flame,
  FileText,
  Wrench,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  FileWarning,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { FIClaimType, FIClaimV2Status, FIClaimDocumentCategory } from '@/types/fi'
import { FI_CLAIM_TYPE_CONFIG, FI_CLAIM_V2_STATUS_CONFIG, FI_CLAIM_DOCUMENT_CATEGORY_CONFIG } from '@/types/fi'

// ============================================================================
// Icon Mappings
// ============================================================================

const CLAIM_TYPE_ICONS: Record<FIClaimType, LucideIcon> = {
  ACCIDENT: Car,
  THEFT: Shield,
  PROPERTY_DAMAGE: Home,
  FIRE: Flame,
  WARRANTY: FileText,
  MECHANICAL: Wrench,
  OTHER: AlertTriangle,
}

const CLAIM_STATUS_ICONS: Record<FIClaimV2Status, LucideIcon> = {
  DRAFT: FileText,
  SUBMITTED: Clock,
  UNDER_REVIEW: Clock,
  APPROVED: CheckCircle2,
  DENIED: XCircle,
  PAID: CheckCircle2,
  CLOSED: XCircle,
}

export function getClaimTypeIcon(type: FIClaimType): LucideIcon {
  return CLAIM_TYPE_ICONS[type] ?? AlertTriangle
}

export function getClaimStatusIcon(status: FIClaimV2Status): LucideIcon {
  return CLAIM_STATUS_ICONS[status] ?? FileWarning
}

// ============================================================================
// Filter Option Generators
// ============================================================================

export interface SelectOption<T extends string> {
  value: T | 'all'
  label: string
}

export function getStatusFilterOptions(): SelectOption<FIClaimV2Status>[] {
  return [
    { value: 'all', label: 'All Statuses' },
    ...Object.entries(FI_CLAIM_V2_STATUS_CONFIG).map(([value, config]) => ({
      value: value as FIClaimV2Status,
      label: config.label,
    })),
  ]
}

export function getTypeFilterOptions(): SelectOption<FIClaimType>[] {
  return [
    { value: 'all', label: 'All Types' },
    ...Object.entries(FI_CLAIM_TYPE_CONFIG).map(([value, config]) => ({
      value: value as FIClaimType,
      label: config.label,
    })),
  ]
}

export function getDocumentCategoryOptions(): Array<{ value: FIClaimDocumentCategory; label: string }> {
  return Object.entries(FI_CLAIM_DOCUMENT_CATEGORY_CONFIG).map(([value, config]) => ({
    value: value as FIClaimDocumentCategory,
    label: config.label,
  }))
}

// ============================================================================
// Claim Type Options with Icons (for NewFIClaimDialog)
// ============================================================================

export interface ClaimTypeOption {
  value: FIClaimType
  label: string
  icon: LucideIcon
  description: string
}

const CLAIM_TYPE_DESCRIPTIONS: Record<FIClaimType, string> = {
  ACCIDENT: 'Vehicle collision or accident damage',
  THEFT: 'Vehicle or contents stolen',
  PROPERTY_DAMAGE: 'Damage to third-party property',
  FIRE: 'Fire damage to vehicle',
  WARRANTY: 'Product warranty claim',
  MECHANICAL: 'Mechanical breakdown',
  OTHER: 'Other type of claim',
}

export function getClaimTypeOptions(): ClaimTypeOption[] {
  return Object.entries(FI_CLAIM_TYPE_CONFIG).map(([value, config]) => ({
    value: value as FIClaimType,
    label: config.label,
    icon: CLAIM_TYPE_ICONS[value as FIClaimType],
    description: CLAIM_TYPE_DESCRIPTIONS[value as FIClaimType],
  }))
}
