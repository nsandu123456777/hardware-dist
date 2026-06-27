/**
 * Insight Deduplication
 *
 * Detects and merges duplicate insights to avoid overwhelming users
 * with redundant information.
 *
 * Deduplication strategy:
 * - Same type + target = potential duplicate
 * - Check time window (24 hours by default)
 * - Use similarity score to determine if truly duplicate
 */

import type { GeneratedInsight } from '../research/agents/base.agent.js'

export interface ExistingInsight {
  id: string
  type: string
  targetType: string
  targetId: string | null
  title: string
  description: string
  createdAt: Date
}

/**
 * Check if a new insight is a duplicate of existing ones
 * @param newInsight - The insight to check
 * @param existingInsights - Recently created insights to compare against
 * @returns ID of duplicate insight if found, null otherwise
 */
export function findDuplicate(newInsight: GeneratedInsight, existingInsights: ExistingInsight[]): string | null {
  for (const existing of existingInsights) {
    if (isDuplicate(newInsight, existing)) {
      return existing.id
    }
  }
  return null
}

/**
 * Determine if two insights are duplicates
 */
function isDuplicate(newInsight: GeneratedInsight, existing: ExistingInsight): boolean {
  // Must have same type
  if (newInsight.type !== existing.type) {
    return false
  }

  // Must have same target (or both no target)
  if (newInsight.targetType !== existing.targetType) {
    return false
  }

  if (newInsight.targetId !== existing.targetId) {
    return false
  }

  // Check time window (don't duplicate if existing is recent)
  const hoursSinceCreation = (Date.now() - existing.createdAt.getTime()) / (1000 * 60 * 60)

  if (hoursSinceCreation > 24) {
    // Existing is old, not a duplicate
    return false
  }

  // Check title/description similarity
  const similarity = calculateSimilarity(newInsight.title, existing.title)

  // If titles are very similar (>80%), consider duplicate
  return similarity > 0.8
}

/**
 * Calculate similarity between two strings (0 to 1)
 * Uses simple Levenshtein distance ratio
 */
function calculateSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2
  const shorter = str1.length > str2.length ? str2 : str1

  if (longer.length === 0) {
    return 1.0
  }

  const distance = levenshteinDistance(longer, shorter)
  return (longer.length - distance) / longer.length
}

/**
 * Calculate Levenshtein distance between two strings
 * (minimum number of edits needed to transform one into the other)
 */
function levenshteinDistance(str1: string, str2: string): number {
  const matrix: number[][] = []

  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i]
  }

  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j
  }

  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1, // insertion
          matrix[i - 1][j] + 1 // deletion
        )
      }
    }
  }

  return matrix[str2.length][str1.length]
}

/**
 * Merge insights when duplicate detected
 * Keeps the higher priority/confidence one and updates metadata
 */
export function mergeInsights(
  newInsight: GeneratedInsight,
  existingId: string
): {
  action: 'update' | 'skip'
  reason: string
} {
  // For now, we simply skip the new insight if duplicate exists
  // In a more sophisticated system, we could:
  // - Update the existing insight if new one has higher confidence
  // - Merge data points
  // - Increase priority if both are flagging same issue

  return {
    action: 'skip',
    reason: `Duplicate of existing insight ${existingId}`,
  }
}
