import { z } from 'zod'

const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

export const createFIProviderSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  code: optionalString(50),
  contactName: optionalString(255),
  contactEmail: optionalString(255).pipe(z.string().email('Invalid email').optional().nullable().or(z.literal(''))),
  contactPhone: optionalString(50),
  website: optionalString(500),
  apiEndpoint: optionalString(500),
  apiConfig: z.record(z.unknown()).default({}),
  chargebackWindowDays: z.number().int().min(0).max(365).default(90),
  isActive: z.boolean().default(true),
})

export const updateFIProviderSchema = createFIProviderSchema.partial()

export const listFIProviderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  isActive: z.preprocess((val) => (val === 'true' ? true : val === 'false' ? false : val), z.boolean().optional()),
  sortBy: z.enum(['name', 'code', 'createdAt', 'updatedAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})

export type CreateFIProviderInput = z.infer<typeof createFIProviderSchema>
export type UpdateFIProviderInput = z.infer<typeof updateFIProviderSchema>
export type ListFIProviderQuery = z.infer<typeof listFIProviderQuerySchema>
