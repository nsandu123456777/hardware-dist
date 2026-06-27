import { z } from 'zod'
import type { PartClassification, PartStatus } from '@/types/part'

export const partFormSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),

  // Identification (required)
  brand: z.string().min(1, 'Brand is required').max(50),
  compatibleModels: z.array(z.string()).min(1, 'At least one compatible model is required'),
  partName: z.string().min(1, 'Part name is required').max(100),
  partNumber: z.string().max(50).optional(),
  oemPartNumber: z.string().max(50).optional(),
  barcode: z.string().max(50).optional(),

  // Classification
  partType: z.string().min(1, 'Part type is required').max(50),
  partClassification: z
    .enum(['GENUINE_OEM', 'AFTERMARKET_BRANDED', 'AFTERMARKET_GENERIC', 'REMANUFACTURED', 'USED'])
    .default('GENUINE_OEM'),
  description: z.string().optional(),

  // Fitment
  yearFrom: z.coerce
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2)
    .optional()
    .nullable(),
  yearTo: z.coerce
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2)
    .optional()
    .nullable(),
  engineType: z.string().max(50).optional(),
  variants: z.array(z.string()).default([]),
  fitmentNotes: z.string().optional(),

  // Pricing
  costPrice: z.coerce.number().min(0).optional().nullable(),
  retailPrice: z.coerce.number().min(0, 'Retail price is required'),
  tradePrice: z.coerce.number().min(0).optional().nullable(),
  wholesalePrice: z.coerce.number().min(0).optional().nullable(),
  coreCharge: z.coerce.number().min(0).optional().nullable(),
  isCorePart: z.boolean().default(false),

  // Inventory
  quantityOnHand: z.coerce.number().int().min(0).default(0),
  minStockLevel: z.coerce.number().int().min(0).default(0),
  maxStockLevel: z.coerce.number().int().min(0).optional().nullable(),
  reorderQuantity: z.coerce.number().int().min(0).optional().nullable(),
  autoReorder: z.boolean().default(false),
  binLocation: z.string().max(50).optional(),

  // Physical
  weight: z.coerce.number().min(0).optional().nullable(),
  length: z.coerce.number().min(0).optional().nullable(),
  width: z.coerce.number().min(0).optional().nullable(),
  height: z.coerce.number().min(0).optional().nullable(),
  unitOfMeasure: z.string().max(20).default('Each'),

  // Supplier
  primarySupplierId: z.string().uuid().optional().nullable(),
  supplierPartNumber: z.string().max(50).optional(),
  leadTimeDays: z.coerce.number().int().min(0).optional().nullable(),
  minOrderQuantity: z.coerce.number().int().min(1).optional().nullable(),

  // Supersession
  supersedesPartId: z.string().uuid().optional().nullable(),

  // Media
  images: z.array(z.string()).default([]),

  // Status
  status: z.enum(['ACTIVE', 'DISCONTINUED', 'PENDING_DISCONTINUATION', 'SUPERSEDED', 'OUT_OF_STOCK']).default('ACTIVE'),
})

export type PartFormValues = z.infer<typeof partFormSchema>

export const PART_CLASSIFICATION_OPTIONS: Array<{ value: PartClassification; label: string }> = [
  { value: 'GENUINE_OEM', label: 'Genuine OEM' },
  { value: 'AFTERMARKET_BRANDED', label: 'Aftermarket (Branded)' },
  { value: 'AFTERMARKET_GENERIC', label: 'Aftermarket (Generic)' },
  { value: 'REMANUFACTURED', label: 'Remanufactured' },
  { value: 'USED', label: 'Used' },
]

export const PART_STATUS_OPTIONS: Array<{ value: PartStatus; label: string }> = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DISCONTINUED', label: 'Discontinued' },
  { value: 'PENDING_DISCONTINUATION', label: 'Pending Discontinuation' },
  { value: 'SUPERSEDED', label: 'Superseded' },
  { value: 'OUT_OF_STOCK', label: 'Out of Stock' },
]

export const PART_TYPE_OPTIONS = [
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

export const UNIT_OF_MEASURE_OPTIONS = [
  'Each',
  'Pair',
  'Set',
  'Kit',
  'Box',
  'Pack',
  'Litre',
  'Gallon',
  'Metre',
  'Foot',
] as const
