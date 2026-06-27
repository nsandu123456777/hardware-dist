import { z } from 'zod'
import { PartClassification, PartStatus } from '../../../generated/prisma/client.js'

// Reusable enums
const partClassificationEnum = z.nativeEnum(PartClassification)
const partStatusEnum = z.nativeEnum(PartStatus)

// Helper to convert empty strings to null/undefined
const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// Part type categories
export const PART_TYPE_CATEGORIES = [
  'Brakes',
  'Engine',
  'Transmission',
  'Electrical',
  'Suspension',
  'Steering',
  'Cooling',
  'Exhaust',
  'Body',
  'Interior',
  'Filters',
  'Fluids',
  'Accessories',
  'Service Kits',
  'Other',
] as const

export const createPartSchema = z.object({
  branchId: z.string().uuid(),

  // Identification (required)
  brand: z.string().min(1, 'Brand is required').max(50),
  compatibleModels: z.array(z.string().max(50)).min(1, 'At least one compatible model is required'),
  partName: z.string().min(1, 'Part name is required').max(100),
  partNumber: optionalString(50), // Auto-generated if not provided
  oemPartNumber: optionalString(50),
  barcode: optionalString(50),

  // Classification
  partType: z.string().min(1, 'Part type is required').max(50),
  partClassification: partClassificationEnum.default('GENUINE_OEM'),
  description: optionalString(),

  // Fitment
  yearFrom: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2)
    .optional()
    .nullable(),
  yearTo: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2)
    .optional()
    .nullable(),
  engineType: optionalString(50),
  variants: z.array(z.string().max(50)).default([]),
  fitmentNotes: optionalString(),

  // Pricing
  costPrice: z.number().min(0).optional().nullable(),
  retailPrice: z.number().min(0),
  tradePrice: z.number().min(0).optional().nullable(),
  wholesalePrice: z.number().min(0).optional().nullable(),
  coreCharge: z.number().min(0).optional().nullable(),
  isCorePart: z.boolean().default(false),

  // Inventory
  quantityOnHand: z.number().int().min(0).default(0),
  minStockLevel: z.number().int().min(0).default(0),
  maxStockLevel: z.number().int().min(0).optional().nullable(),
  reorderQuantity: z.number().int().min(0).optional().nullable(),
  autoReorder: z.boolean().default(false),
  binLocation: optionalString(50),

  // Physical
  weight: z.number().min(0).optional().nullable(),
  length: z.number().min(0).optional().nullable(),
  width: z.number().min(0).optional().nullable(),
  height: z.number().min(0).optional().nullable(),
  unitOfMeasure: z.string().max(20).default('Each'),

  // Supplier
  primarySupplierId: emptyToNull(z.string().uuid().optional().nullable()),
  supplierPartNumber: optionalString(50),
  leadTimeDays: z.number().int().min(0).optional().nullable(),
  minOrderQuantity: z.number().int().min(1).optional().nullable(),

  // Supersession
  supersedesPartId: emptyToNull(z.string().uuid().optional().nullable()),

  // Media
  images: z.array(z.string()).default([]),

  // Status
  status: partStatusEnum.default('ACTIVE'),
})

export const updatePartSchema = createPartSchema.partial().omit({ partNumber: true })

export const updatePartStatusSchema = z.object({
  status: partStatusEnum,
  notes: z.string().optional(),
})

export const adjustStockSchema = z.object({
  quantity: z.number().int(), // Can be positive (add) or negative (remove)
  reason: z.string().min(1, 'Reason is required').max(255),
  referenceType: z.string().optional(),
  referenceId: z.string().optional(),
})

export const listPartQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  branchId: z.string().uuid().optional(),
  brand: z.string().optional(),
  compatibleModel: z.string().optional(),
  partType: z.string().optional(),
  partClassification: partClassificationEnum.optional(),
  status: z.union([partStatusEnum, z.array(partStatusEnum)]).optional(),
  supplierId: z.string().uuid().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock', 'on_order']).optional(),
  binLocation: z.string().optional(),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'partName', 'partNumber', 'brand', 'retailPrice', 'quantityOnHand'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type CreatePartInput = z.infer<typeof createPartSchema>
export type UpdatePartInput = z.infer<typeof updatePartSchema>
export type UpdatePartStatusInput = z.infer<typeof updatePartStatusSchema>
export type AdjustStockInput = z.infer<typeof adjustStockSchema>
export type ListPartQuery = z.infer<typeof listPartQuerySchema>
