// Staffing derivation (R.12 commercial chain — NSA fork)
//
// Shared by the invoice flow (markPaid) and the quote→invoice conversion flow
// (which advances the existing Job to Confirmed). Maps commercial-document line
// items to security staffing requirements (role + headcount).

import type { Prisma } from '../../generated/prisma/client.js'

export type DerivedStaffing = {
  role: 'armed_guard' | 'close_protection' | 'tactical' | 'driver'
  requiredCount: number
}

/**
 * Map a line item's description to a security staffing role. Returns null for
 * line items that don't correspond to a staffable role (they're skipped).
 */
export function lineItemToRole(description: string): DerivedStaffing['role'] | null {
  const d = description.toLowerCase()
  if (d.includes('close protection') || d.includes('bodyguard')) return 'close_protection'
  if (d.includes('tactical')) return 'tactical'
  if (d.includes('driver')) return 'driver'
  if (d.includes('armed') || d.includes('guard') || d.includes('guarding')) return 'armed_guard'
  return null
}

/**
 * Derive staffing requirements (role + count) from line items. Quantities are
 * interpreted as headcount when small; large values (e.g. hour-based line items)
 * fall back to a count of 1 to avoid absurd requirements. Roles are merged so two
 * "armed guard" lines become a single requirement with summed counts. If nothing
 * maps, falls back to a single armed-guard requirement so the job is always staffable.
 */
export function deriveStaffingRequirements(
  lineItems: Array<{ description: string; quantity: Prisma.Decimal | number }>
): DerivedStaffing[] {
  const byRole = new Map<DerivedStaffing['role'], number>()
  for (const item of lineItems) {
    const role = lineItemToRole(item.description)
    if (!role) continue
    const qtyNum = typeof item.quantity === 'number' ? item.quantity : item.quantity.toNumber()
    const rounded = Math.round(qtyNum)
    const count = rounded >= 1 && rounded <= 20 ? rounded : 1
    byRole.set(role, (byRole.get(role) ?? 0) + count)
  }
  if (byRole.size === 0) {
    return [{ role: 'armed_guard', requiredCount: 1 }]
  }
  return Array.from(byRole.entries()).map(([role, requiredCount]) => ({ role, requiredCount }))
}
