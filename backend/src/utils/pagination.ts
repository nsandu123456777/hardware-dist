import type { FastifyRequest } from 'fastify'
import { z } from 'zod'

/**
 * Standard pagination query parameters schema.
 * Use cursor-based for large datasets, offset for small lists.
 */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(), // For cursor-based pagination
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type PaginationParams = z.infer<typeof paginationSchema>

/**
 * Parse pagination from request query.
 */
export function parsePagination(request: FastifyRequest): PaginationParams {
  const result = paginationSchema.safeParse(request.query)
  if (!result.success) {
    return { page: 1, limit: 20, sortOrder: 'desc' }
  }
  return result.data
}

/**
 * Calculate Prisma skip/take from pagination params.
 */
export function getPrismaOffsets(params: PaginationParams) {
  return {
    skip: (params.page - 1) * params.limit,
    take: params.limit,
  }
}

/**
 * Build pagination meta for response.
 */
export function buildPaginationMeta(total: number, params: PaginationParams): PaginationMeta {
  return {
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.ceil(total / params.limit),
    hasNextPage: params.page * params.limit < total,
    hasPrevPage: params.page > 1,
  }
}

export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

/**
 * Cursor-based pagination for large datasets.
 * Use when total count is expensive or dataset is large.
 */
export interface CursorPaginationMeta {
  limit: number
  nextCursor: string | null
  hasMore: boolean
}

/**
 * Encode cursor from ID and timestamp.
 */
export function encodeCursor(id: string, createdAt: Date): string {
  return Buffer.from(`${id}:${createdAt.toISOString()}`).toString('base64url')
}

/**
 * Decode cursor to ID and timestamp.
 */
export function decodeCursor(cursor: string): { id: string; createdAt: Date } | null {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8')
    const [id, timestamp] = decoded.split(':')
    if (!id || !timestamp) return null
    return { id, createdAt: new Date(timestamp) }
  } catch {
    return null
  }
}

/**
 * Build cursor pagination Prisma query.
 */
export function getCursorPrismaQuery(cursor: string | undefined, limit: number) {
  const decoded = cursor ? decodeCursor(cursor) : null

  return {
    take: limit + 1, // Fetch one extra to check if there are more
    ...(decoded && {
      cursor: { id: decoded.id },
      skip: 1, // Skip the cursor item itself
    }),
    orderBy: { createdAt: 'desc' as const },
  }
}

/**
 * Process cursor pagination results.
 */
export function processCursorResults<T extends { id: string; createdAt: Date }>(
  items: T[],
  limit: number
): { data: T[]; meta: CursorPaginationMeta } {
  const hasMore = items.length > limit
  const data = hasMore ? items.slice(0, -1) : items
  const lastItem = data[data.length - 1]

  return {
    data,
    meta: {
      limit,
      nextCursor: hasMore && lastItem ? encodeCursor(lastItem.id, lastItem.createdAt) : null,
      hasMore,
    },
  }
}
