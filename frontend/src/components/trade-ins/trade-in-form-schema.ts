import { z } from 'zod'

// VIN validation - same as vehicle form
const vinRegex = /^[A-HJ-NPR-Z0-9]{17}$/i

export const tradeInFormSchema = z.object({
  branchId: z.string().min(1, 'Branch is required'),
  contactId: z.string().min(1, 'Contact is required'),

  // Vehicle details
  vin: z
    .string()
    .transform((val) => val?.toUpperCase().trim() || '')
    .refine((val) => !val || val.length === 0 || val.length === 17, 'VIN must be exactly 17 characters')
    .refine((val) => !val || val.length === 0 || !/[IOQ]/i.test(val), 'VIN cannot contain letters I, O, or Q')
    .refine((val) => !val || val.length === 0 || vinRegex.test(val), 'VIN must contain only valid characters')
    .optional()
    .nullable(),
  registrationNo: z.string().max(20).optional().nullable(),
  make: z.string().min(1, 'Make is required').max(50),
  model: z.string().min(1, 'Model is required').max(50),
  variant: z.string().max(100).optional().nullable(),
  year: z.coerce
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2),
  bodyType: z.string().max(50).optional().nullable(),
  engineSize: z.string().max(20).optional().nullable(),
  fuelType: z.string().optional().nullable(),
  transmission: z.string().optional().nullable(),
  drivetrain: z.string().optional().nullable(),
  mileage: z.coerce.number().int().min(0).default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: z.string().max(50).optional().nullable(),
  interiorColor: z.string().max(50).optional().nullable(),

  // Notes
  customerNotes: z.string().optional().nullable(),
})

export type TradeInFormValues = z.infer<typeof tradeInFormSchema>

export const FUEL_TYPE_OPTIONS = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'LPG', label: 'LPG' },
]

export const TRANSMISSION_OPTIONS = [
  { value: 'MANUAL', label: 'Manual' },
  { value: 'AUTOMATIC', label: 'Automatic' },
  { value: 'CVT', label: 'CVT' },
  { value: 'DCT', label: 'DCT' },
]

export const DRIVETRAIN_OPTIONS = [
  { value: 'FWD', label: 'Front-Wheel Drive' },
  { value: 'RWD', label: 'Rear-Wheel Drive' },
  { value: 'AWD', label: 'All-Wheel Drive' },
  { value: 'FOURWD', label: '4WD' },
]

export const BODY_TYPE_OPTIONS = [
  { value: 'Sedan', label: 'Sedan' },
  { value: 'SUV', label: 'SUV' },
  { value: 'Hatchback', label: 'Hatchback' },
  { value: 'Bakkie', label: 'Bakkie' },
  { value: 'Coupe', label: 'Coupe' },
  { value: 'Convertible', label: 'Convertible' },
  { value: 'Van', label: 'Van' },
  { value: 'Wagon', label: 'Wagon' },
]
