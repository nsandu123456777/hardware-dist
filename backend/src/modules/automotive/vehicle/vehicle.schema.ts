import { z } from 'zod'
import { VehicleStatus, FuelType, TransmissionType, DrivetrainType } from '../../../generated/prisma/client.js'

// Reusable enums as Zod enums
const vehicleStatusEnum = z.nativeEnum(VehicleStatus)
const fuelTypeEnum = z.nativeEnum(FuelType)
const transmissionTypeEnum = z.nativeEnum(TransmissionType)
const drivetrainTypeEnum = z.nativeEnum(DrivetrainType)

// Helper to convert empty strings to null/undefined for optional fields
const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// Accessories schema
const accessoriesSchema = z
  .object({
    exterior: z.array(z.string()).optional().default([]),
    interior: z.array(z.string()).optional().default([]),
  })
  .default({})

export const createVehicleSchema = z.object({
  branchId: z.string().uuid(),
  vin: emptyToNull(z.string().length(17).optional().nullable()),
  stockNumber: emptyToNull(z.string().max(20).optional()), // Auto-generated if not provided
  registrationNo: optionalString(20),
  make: z.string().min(1).max(50),
  model: z.string().min(1).max(50),
  variant: optionalString(100),
  year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2),
  bodyType: optionalString(50),
  engineSize: optionalString(20),
  engineCode: optionalString(20),
  fuelType: emptyToNull(fuelTypeEnum.optional().nullable()),
  transmission: emptyToNull(transmissionTypeEnum.optional().nullable()),
  drivetrain: emptyToNull(drivetrainTypeEnum.optional().nullable()),
  seats: z.number().int().min(1).max(50).optional().nullable(),
  doors: z.number().int().min(1).max(10).optional().nullable(),
  mileage: z.number().int().min(0).default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: optionalString(50),
  interiorColor: optionalString(50),
  costPrice: z.number().min(0).optional().nullable(),
  listPrice: z.number().min(0).optional().nullable(),
  salePrice: z.number().min(0).optional().nullable(),
  currency: z.string().length(3).default('ZAR'),
  status: vehicleStatusEnum.default('IN_STOCK'),
  condition: emptyToNull(z.enum(['New', 'Used', 'Demo']).optional().nullable()),
  features: z.array(z.string()).default([]),
  accessories: accessoriesSchema,
  description: optionalString(),
  notes: optionalString(),
  hasServiceHistory: z.boolean().default(false),
  purchaseDate: emptyToNull(z.string().optional().nullable()),
  arrivalDate: emptyToNull(z.string().optional().nullable()),
  source: optionalString(50),
  sourceId: emptyToNull(z.string().uuid().optional().nullable()),
})

export const updateVehicleSchema = createVehicleSchema.partial().omit({ stockNumber: true })

export const updateVehicleStatusSchema = z.object({
  status: vehicleStatusEnum,
  notes: z.string().optional(),
})

export const listVehicleQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  branchId: z.string().uuid().optional(),
  status: z.union([vehicleStatusEnum, z.array(vehicleStatusEnum)]).optional(),
  make: z.string().optional(),
  model: z.string().optional(),
  year: z.coerce.number().int().optional(),
  minYear: z.coerce.number().int().optional(),
  maxYear: z.coerce.number().int().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  condition: z.string().optional(),
  fuelType: fuelTypeEnum.optional(),
  transmission: transmissionTypeEnum.optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'make', 'model', 'year', 'listPrice', 'stockNumber']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>
export type UpdateVehicleStatusInput = z.infer<typeof updateVehicleStatusSchema>
export type ListVehicleQuery = z.infer<typeof listVehicleQuerySchema>
