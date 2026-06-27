import { z } from 'zod'

// VIN validation function matching backend
const vinRegex = /^[A-HJ-NPR-Z0-9]{17}$/i

const vinValidation = z
  .string()
  .transform((val) => val?.toUpperCase().trim())
  .refine((val) => !val || val.length === 0 || val.length === 17, 'VIN must be exactly 17 characters')
  .refine((val) => !val || val.length === 0 || !/[IOQ]/i.test(val), 'VIN cannot contain letters I, O, or Q')
  .refine(
    (val) => !val || val.length === 0 || vinRegex.test(val),
    'VIN must contain only letters (except I, O, Q) and numbers'
  )
  .optional()
  .nullable()

export const vehicleFormSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  stockNumber: z
    .string()
    .max(20, 'Stock number must be 20 characters or less')
    .optional()
    .nullable()
    .transform((val) => val?.trim() || null),
  vin: vinValidation,
  registrationNo: z.string().max(20, 'Registration number must be 20 characters or less').optional().nullable(),
  make: z.string().min(1, 'Make is required').max(50, 'Make must be 50 characters or less'),
  model: z.string().min(1, 'Model is required').max(50, 'Model must be 50 characters or less'),
  variant: z.string().max(100, 'Variant must be 100 characters or less').optional().nullable(),
  year: z.coerce
    .number()
    .int('Year must be a whole number')
    .min(1900, 'Year must be 1900 or later')
    .max(new Date().getFullYear() + 2, 'Year cannot be more than 2 years in the future'),
  bodyType: z.string().max(50, 'Body type must be 50 characters or less').optional().nullable(),
  engineSize: z.string().max(20, 'Engine size must be 20 characters or less').optional().nullable(),
  engineCode: z.string().max(20, 'Engine code must be 20 characters or less').optional().nullable(),
  fuelType: z.enum(['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'PLUGIN_HYBRID', 'OTHER']).optional().nullable(),
  transmission: z.enum(['MANUAL', 'AUTOMATIC', 'CVT', 'DCT', 'OTHER']).optional().nullable(),
  drivetrain: z.enum(['FWD', 'RWD', 'AWD', 'FOUR_WD']).optional().nullable(),
  seats: z.coerce
    .number()
    .int('Seats must be a whole number')
    .min(1, 'Seats must be at least 1')
    .max(50, 'Seats cannot exceed 50')
    .optional()
    .nullable(),
  doors: z.coerce
    .number()
    .int('Doors must be a whole number')
    .min(1, 'Doors must be at least 1')
    .max(10, 'Doors cannot exceed 10')
    .optional()
    .nullable(),
  mileage: z.coerce
    .number()
    .int('Mileage must be a whole number')
    .min(0, 'Mileage cannot be negative')
    .max(10000000, 'Mileage seems too high')
    .default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: z.string().max(50, 'Exterior color must be 50 characters or less').optional().nullable(),
  interiorColor: z.string().max(50, 'Interior color must be 50 characters or less').optional().nullable(),
  costPrice: z.coerce.number().min(0, 'Cost price cannot be negative').optional().nullable(),
  listPrice: z.coerce.number().min(0, 'List price cannot be negative').optional().nullable(),
  salePrice: z.coerce.number().min(0, 'Sale price cannot be negative').optional().nullable(),
  currency: z.string().length(3, 'Currency must be a 3-letter code (e.g., ZAR, USD)').default('ZAR'),
  status: z.enum(['IN_STOCK', 'RESERVED', 'SOLD', 'IN_TRANSIT', 'IN_WORKSHOP']).default('IN_STOCK'),
  condition: z.enum(['New', 'Used', 'Demo']).optional().nullable(),
  features: z.array(z.string()).default([]),
  accessories: z
    .object({
      exterior: z.array(z.string()).default([]),
      interior: z.array(z.string()).default([]),
    })
    .default({ exterior: [], interior: [] }),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  hasServiceHistory: z.boolean().default(false),
  purchaseDate: z.string().optional().nullable(),
  arrivalDate: z.string().optional().nullable(),
  source: z.string().max(50, 'Source must be 50 characters or less').optional().nullable(),
  sourceId: z.string().optional().nullable(),
})

export type VehicleFormValues = z.infer<typeof vehicleFormSchema>

export const FUEL_TYPE_OPTIONS = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'PLUGIN_HYBRID', label: 'Plug-in Hybrid' },
  { value: 'OTHER', label: 'Other' },
]

export const TRANSMISSION_OPTIONS = [
  { value: 'MANUAL', label: 'Manual' },
  { value: 'AUTOMATIC', label: 'Automatic' },
  { value: 'CVT', label: 'CVT' },
  { value: 'DCT', label: 'DCT' },
  { value: 'OTHER', label: 'Other' },
]

export const DRIVETRAIN_OPTIONS = [
  { value: 'FWD', label: 'Front-Wheel Drive' },
  { value: 'RWD', label: 'Rear-Wheel Drive' },
  { value: 'AWD', label: 'All-Wheel Drive' },
  { value: 'FOUR_WD', label: '4x4' },
]

export const BODY_TYPE_OPTIONS = [
  'Sedan',
  'SUV',
  'Bakkie',
  'Hatchback',
  'Coupe',
  'Convertible',
  'Wagon',
  'Van',
  'Crossover',
  'MPV',
  'Sports Car',
  'Other',
]

export const SOURCE_OPTIONS = ['Trade-In', 'Auction', 'Purchase', 'Consignment', 'Transfer', 'Other']
