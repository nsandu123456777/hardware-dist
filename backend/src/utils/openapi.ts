import { zodToJsonSchema } from 'zod-to-json-schema'
import type { ZodSchema } from 'zod'

/**
 * Convert a Zod schema to OpenAPI-compatible JSON Schema.
 * Use this in route schema definitions.
 */
export function zodToOpenAPI(schema: ZodSchema, name?: string) {
  const jsonSchema = zodToJsonSchema(schema, {
    name,
    $refStrategy: 'none', // Inline all schemas for simplicity
  })

  // Remove $schema property (not valid in OpenAPI)
  const { $schema, ...rest } = jsonSchema as Record<string, unknown>
  return rest
}

/**
 * Standard API response envelope.
 * All API responses should follow this format.
 */
export const responseEnvelope = {
  success: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: true },
      data: { type: 'object' },
    },
    required: ['success', 'data'],
  },
  error: {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: false },
      error: {
        type: 'object',
        properties: {
          code: { type: 'string', example: 'NOT_FOUND' },
          message: { type: 'string', example: 'Resource not found' },
          details: { type: 'object' },
        },
        required: ['code', 'message'],
      },
    },
    required: ['success', 'error'],
  },
}

/**
 * Create paginated response schema.
 */
export function paginatedResponse(itemSchema: object) {
  return {
    type: 'object',
    properties: {
      success: { type: 'boolean', example: true },
      data: {
        type: 'array',
        items: itemSchema,
      },
      meta: {
        type: 'object',
        properties: {
          total: { type: 'integer', example: 100 },
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          totalPages: { type: 'integer', example: 5 },
        },
        required: ['total', 'page', 'limit', 'totalPages'],
      },
    },
    required: ['success', 'data', 'meta'],
  }
}
