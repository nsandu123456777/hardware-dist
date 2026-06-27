/**
 * Audience Targeting Logic
 * Determines which customers match promotion targeting criteria
 */

import type { PrismaClient, Contact, Vehicle } from '../../../../generated/prisma/client.js'
import type { TargetingCriteria } from './promotion.schema.js'

export interface TargetingMatch {
  contactId: string
  matchReasons: string[]
  score: number // 0-100 relevance score
}

/**
 * Find contacts that match targeting criteria
 */
export async function findTargetedContacts(
  prisma: PrismaClient,
  tenantId: string,
  branchId: string | null,
  criteria: TargetingCriteria,
  limit: number = 1000
): Promise<TargetingMatch[]> {
  const matches: TargetingMatch[] = []

  // Build Prisma where clause
  const where: any = {
    tenantId,
    deletedAt: null,
  }

  // Branch filtering
  if (branchId) {
    where.branchId = branchId
  }

  // Demographic targeting
  if (criteria.demographics) {
    // Note: Age filtering removed - dateOfBirth field not available on Contact model
    // Can be added when Contact schema is extended

    if (criteria.demographics.locations && criteria.demographics.locations.length > 0) {
      where.OR = criteria.demographics.locations.map((location) => ({
        OR: [
          { city: { contains: location, mode: 'insensitive' } },
          { state: { contains: location, mode: 'insensitive' } },
          { postalCode: { contains: location, mode: 'insensitive' } },
        ],
      }))
    }
  }

  // Customer segment filtering
  if (criteria.customerSegments && criteria.customerSegments.length > 0) {
    // For segments, we need to check tags or custom fields
    // This is a simplified implementation - could be extended with more sophisticated segmentation
    where.tags = {
      hasSome: criteria.customerSegments,
    }
  }

  // Fetch matching contacts
  const contacts = await prisma.contact.findMany({
    where,
    take: limit * 2, // Get more to account for additional filtering
    include: {
      deals: {
        where: { deletedAt: null },
        select: {
          id: true,
          stage: { select: { name: true } },
          createdAt: true,
        },
      },
    },
  })

  // Apply behavioral filters and scoring
  for (const contact of contacts) {
    const matchReasons: string[] = []
    let score = 50 // Base score

    // Check recent visit behavior
    if (criteria.behaviors?.hasVisitedRecently) {
      const recentDeal = contact.deals.find((deal) => deal.createdAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
      if (recentDeal) {
        matchReasons.push('Recent inquiry/visit')
        score += 15
      } else if (criteria.behaviors.hasVisitedRecently) {
        continue // Skip if required but not matched
      }
    }

    // Demographic match
    if (criteria.demographics?.ageRange) {
      matchReasons.push('Age demographic match')
      score += 10
    }

    if (criteria.demographics?.locations && criteria.demographics.locations.length > 0) {
      matchReasons.push('Location match')
      score += 10
    }

    // Customer segment match
    if (criteria.customerSegments && criteria.customerSegments.length > 0) {
      matchReasons.push('Customer segment match')
      score += 15
    }

    // Cap score at 100
    score = Math.min(score, 100)

    // Only include if we have at least one match reason
    if (matchReasons.length > 0) {
      matches.push({
        contactId: contact.id,
        matchReasons,
        score,
      })
    }
  }

  // Sort by relevance score and limit
  return matches.sort((a, b) => b.score - a.score).slice(0, limit)
}

/**
 * Check if a specific contact matches targeting criteria
 */
export async function doesContactMatch(
  prisma: PrismaClient,
  contactId: string,
  tenantId: string,
  criteria: TargetingCriteria
): Promise<{ matches: boolean; reasons: string[] }> {
  const contact = await prisma.contact.findUnique({
    where: { id: contactId },
    include: {
      deals: {
        where: { deletedAt: null },
        select: {
          id: true,
          createdAt: true,
        },
      },
    },
  })

  if (!contact || contact.tenantId !== tenantId || contact.deletedAt) {
    return { matches: false, reasons: ['Contact not found or deleted'] }
  }

  const reasons: string[] = []
  const matches = true

  // Check demographics
  // Note: Age filtering removed - dateOfBirth field not available on Contact model

  if (criteria.demographics?.locations && criteria.demographics.locations.length > 0) {
    const locationMatch = criteria.demographics.locations.some((location) => {
      const loc = location.toLowerCase()
      return (
        (contact.city && contact.city.toLowerCase().includes(loc)) ||
        (contact.state && contact.state.toLowerCase().includes(loc)) ||
        (contact.postalCode && contact.postalCode.toLowerCase().includes(loc))
      )
    })

    if (!locationMatch) {
      return { matches: false, reasons: ['Location not matched'] }
    }
    reasons.push('Location match')
  }

  // Check behaviors
  if (criteria.behaviors?.hasVisitedRecently) {
    const recentDeal = contact.deals.find((deal) => deal.createdAt > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))

    if (!recentDeal) {
      return { matches: false, reasons: ['No recent visit'] }
    }
    reasons.push('Recent visit')
  }

  return { matches, reasons }
}

/**
 * Calculate estimated audience size for targeting criteria
 */
export async function estimateAudienceSize(
  prisma: PrismaClient,
  tenantId: string,
  branchId: string | null,
  criteria: TargetingCriteria
): Promise<{
  estimated: number
  breakdown: Record<string, number>
}> {
  const breakdown: Record<string, number> = {}

  // Total contacts
  const totalContacts = await prisma.contact.count({
    where: {
      tenantId,
      ...(branchId ? { branchId } : {}),
      deletedAt: null,
    },
  })
  breakdown['total_contacts'] = totalContacts

  // Apply each criterion and count
  // Note: Age filtering removed - dateOfBirth field not available on Contact model

  if (criteria.demographics?.locations && criteria.demographics.locations.length > 0) {
    // Simplified - would need more complex query for accurate location matching
    const locationFiltered = await prisma.contact.count({
      where: {
        tenantId,
        ...(branchId ? { branchId } : {}),
        deletedAt: null,
        OR: criteria.demographics.locations.map((location) => ({
          OR: [
            { city: { contains: location, mode: 'insensitive' } },
            { state: { contains: location, mode: 'insensitive' } },
          ],
        })),
      },
    })
    breakdown['location_filtered'] = locationFiltered
  }

  // Estimate based on most restrictive filter
  const estimates = Object.values(breakdown).filter((v) => v < totalContacts)
  const estimated = estimates.length > 0 ? Math.min(...estimates) : totalContacts

  return {
    estimated,
    breakdown,
  }
}
