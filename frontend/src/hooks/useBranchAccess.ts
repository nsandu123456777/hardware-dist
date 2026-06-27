import { useAuthStore } from '@/store/auth'
import { devLog } from '@/lib/devLog'
import type { BranchPositionInfo } from '@/types/api'

/** Position level constants matching backend */
export const POSITION_LEVELS = {
  STAFF: 0,
  SENIOR: 1,
  MANAGER: 2,
  DIRECTOR: 3,
} as const

/**
 * Branch Access Hook
 *
 * Provides branch-level access control information for the current user
 * in the current tenant. Used to determine:
 * - Whether user has corporate-level access (sees all branches)
 * - Which branches the user can access
 * - Whether user can manage branches (create/update/delete)
 * - User's position level for approval workflows
 */
export function useBranchAccess() {
  const currentTenant = useAuthStore((state) => state.currentTenant)
  const tenants = useAuthStore((state) => state.tenants)

  // Find current tenant membership
  const membership = tenants.find((t) => t.tenant.id === currentTenant?.id)

  const isOwner = membership?.isOwner ?? false
  const isCorporate = membership?.isCorporate ?? false
  const effectiveCorporate = membership?.effectiveCorporate ?? false
  const primaryBranchId = membership?.primaryBranchId ?? null
  const branchIds = membership?.branchIds ?? []
  const maxPositionLevel = membership?.maxPositionLevel ?? null
  const branchPositions = membership?.branchPositions ?? []

  // Corporate users and owners can see all branches (uses effectiveCorporate which includes directors)
  const canViewAllBranches = effectiveCorporate

  // Corporate users and owners can manage branches (create/update/delete)
  const canManageBranches = effectiveCorporate

  // Check if user can access a specific branch
  const canAccessBranch = (branchId: string): boolean => {
    if (canViewAllBranches) return true
    return branchIds.includes(branchId)
  }

  // Check if user has manager-level position at a specific branch
  const isManagerAtBranch = (branchId: string): boolean => {
    if (effectiveCorporate) return true
    const position = branchPositions.find((p) => p.branchId === branchId)
    return position !== undefined && position.positionLevel >= POSITION_LEVELS.MANAGER
  }

  // Check if user has manager-level position at any branch
  const isManagerAtAnyBranch = (): boolean => {
    if (effectiveCorporate) return true
    return maxPositionLevel !== null && maxPositionLevel >= POSITION_LEVELS.MANAGER
  }

  // Get user's position at a specific branch
  const getPositionAtBranch = (branchId: string): BranchPositionInfo | null => {
    return branchPositions.find((p) => p.branchId === branchId) ?? null
  }

  // Debug logging in development (only when tenant changes)
  if (currentTenant) {
    devLog.debug('[useBranchAccess]', {
      tenantId: currentTenant.id,
      isOwner,
      isCorporate,
      effectiveCorporate,
      canViewAllBranches,
      canManageBranches,
      primaryBranchId,
      branchCount: branchIds.length,
      maxPositionLevel,
    })
  }

  return {
    // Access flags
    isOwner,
    isCorporate,
    effectiveCorporate,
    canViewAllBranches,
    canManageBranches,

    // Branch assignments
    primaryBranchId,
    branchIds,
    branchPositions,
    maxPositionLevel,

    // Helper functions
    canAccessBranch,
    isManagerAtBranch,
    isManagerAtAnyBranch,
    getPositionAtBranch,
  }
}

/**
 * Check if user has access to a specific branch
 * Standalone function for use outside of React components
 */
export function checkBranchAccess(branchId: string): boolean {
  const state = useAuthStore.getState()
  const currentTenant = state.currentTenant
  const tenants = state.tenants

  const membership = tenants.find((t) => t.tenant.id === currentTenant?.id)
  if (!membership) return false

  // Use effectiveCorporate which includes owners, explicit corporate flag, and directors
  if (membership.effectiveCorporate) return true

  // Check branch assignment
  return membership.branchIds.includes(branchId)
}
