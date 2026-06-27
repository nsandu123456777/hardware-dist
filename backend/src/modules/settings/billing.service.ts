/**
 * Billing Service (STUB)
 *
 * This service requires Plan/Subscription/UsageRecord Prisma models that
 * are not yet added to the schema. All functions throw NotImplemented errors.
 */

export interface UsageMetrics {
  contacts: number
  deals: number
  teamMembers: number
  sequences: number
  emailsSentThisMonth: number
  storageUsedGb: number
}

const NOT_IMPLEMENTED = new Error('Billing service not implemented - missing Prisma models')

export async function getPlans(): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function getSubscription(_tenantId: string): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function getUsage(_tenantId: string): Promise<never> {
  throw NOT_IMPLEMENTED
}

export async function checkLimit(
  _tenantId: string,
  _metric: keyof UsageMetrics
): Promise<{ allowed: boolean; current: number; limit: number }> {
  // Default to allowing all operations when billing is not implemented
  return { allowed: true, current: 0, limit: -1 }
}

export async function incrementUsage(_tenantId: string, _metric: string, _amount = 1): Promise<void> {
  // No-op when billing is not implemented
}

export async function checkFeatureAccess(_tenantId: string, _feature: string): Promise<boolean> {
  // Default to allowing all features when billing is not implemented
  return true
}

export async function seedPlans(): Promise<void> {
  // No-op when billing is not implemented
}
