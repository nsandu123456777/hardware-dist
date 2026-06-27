import { z } from 'zod'
import {
  TradeInStatus,
  ConditionRating,
  FuelType,
  TransmissionType,
  DrivetrainType,
  TradeInSettlementMethod,
  TradeInClearanceStatus,
} from '../../../generated/prisma/client.js'

// Helper to convert empty strings to null (from vehicle.schema.ts)
const emptyToNull = <T extends z.ZodTypeAny>(schema: T) => z.preprocess((val) => (val === '' ? null : val), schema)

const optionalString = (maxLen?: number) => {
  const base = maxLen ? z.string().max(maxLen) : z.string()
  return emptyToNull(base.optional().nullable())
}

// Enums
const tradeInStatusEnum = z.nativeEnum(TradeInStatus)
const conditionRatingEnum = z.nativeEnum(ConditionRating)
const fuelTypeEnum = z.nativeEnum(FuelType)
const transmissionTypeEnum = z.nativeEnum(TransmissionType)
const drivetrainTypeEnum = z.nativeEnum(DrivetrainType)
const settlementMethodEnum = z.nativeEnum(TradeInSettlementMethod)
const clearanceStatusEnum = z.nativeEnum(TradeInClearanceStatus)

// Contact input for trade-ins
const tradeInContactSchema = z.object({
  contactId: z.string().uuid(),
  role: z.string().max(50).optional(),
  isPrimary: z.boolean().default(false),
})

export const createTradeInSchema = z.object({
  branchId: z.string().uuid(),

  // Vehicle details
  vin: emptyToNull(z.string().length(17).optional().nullable()),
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
  fuelType: emptyToNull(fuelTypeEnum.optional().nullable()),
  transmission: emptyToNull(transmissionTypeEnum.optional().nullable()),
  drivetrain: emptyToNull(drivetrainTypeEnum.optional().nullable()),
  mileage: z.number().int().min(0).default(0),
  mileageUnit: z.enum(['km', 'mi']).default('km'),
  exteriorColor: optionalString(50),
  interiorColor: optionalString(50),
  registrationNo: optionalString(20),

  // Condition (optional on create, required for appraisal)
  exteriorCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  interiorCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  mechanicalCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  overallCondition: emptyToNull(conditionRatingEnum.optional().nullable()),
  hasServiceHistory: z.boolean().default(false),
  hasDamage: z.boolean().default(false),
  damageDescription: optionalString(),

  // Valuation (optional on create)
  marketValue: z.number().min(0).optional().nullable(),
  offeredValue: z.number().min(0).optional().nullable(),
  currency: z.string().length(3).default('ZAR'),

  // Notes
  customerNotes: optionalString(),

  // Contacts (single contactId for backward compat, or full contacts array)
  contactId: z.string().uuid().optional(),
  contacts: z.array(tradeInContactSchema).optional(),
})

export const updateTradeInSchema = createTradeInSchema.partial().extend({
  appraisalNotes: optionalString(),
  internalNotes: optionalString(),
  acceptedValue: z.number().min(0).optional().nullable(),
})

export const updateTradeInStatusSchema = z.object({
  status: tradeInStatusEnum,
  notes: z.string().optional(),
})

export const listTradeInQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  branchId: z.string().uuid().optional(),
  status: z.union([tradeInStatusEnum, z.array(tradeInStatusEnum)]).optional(),
  make: z.string().optional(),
  model: z.string().optional(),
  contactId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'make', 'model', 'year', 'offeredValue']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
})

// Approval schemas
export const requestApprovalSchema = z.object({
  // Optional - request can be implicit from status transition
})

export const approveTradeInSchema = z.object({
  notes: z.string().max(500).optional(),
})

export const rejectTradeInSchema = z.object({
  reason: z.string().min(1, 'Rejection reason is required').max(500),
})

// Finance/Settlement Schemas (Phase 1)
export const updateFinanceInfoSchema = z.object({
  hasOutstandingFinance: z.boolean(),
  outstandingFinanceAmount: z.number().min(0).optional().nullable(),
  lienHolderName: optionalString(100),
  lienHolderPhone: optionalString(20),
  lienHolderAccountNo: optionalString(50),
  lienHolderEmail: optionalString(255),
})

export const updateSettlementInfoSchema = z.object({
  settlementAmount: z.number().min(0).optional().nullable(),
  settlementDate: z.coerce.date().optional().nullable(),
  settlementMethod: emptyToNull(settlementMethodEnum.optional().nullable()),
  settlementReference: optionalString(100),
  settlementNotes: optionalString(),
})

export const updateClearanceStatusSchema = z.object({
  clearanceStatus: clearanceStatusEnum,
  clearanceDocumentUrl: optionalString(),
})

export const requestClearanceSchema = z.object({
  notes: z.string().max(500).optional(),
})

export const receiveClearanceSchema = z.object({
  clearanceDocumentUrl: z.string().url().optional(),
  notes: z.string().max(500).optional(),
})

// Overview endpoint query schema
export const overviewQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
})

export type CreateTradeInInput = z.infer<typeof createTradeInSchema>
export type UpdateTradeInInput = z.infer<typeof updateTradeInSchema>
export type UpdateTradeInStatusInput = z.infer<typeof updateTradeInStatusSchema>
export type ListTradeInQuery = z.infer<typeof listTradeInQuerySchema>
export type ApproveTradeInInput = z.infer<typeof approveTradeInSchema>
export type RejectTradeInInput = z.infer<typeof rejectTradeInSchema>
export type UpdateFinanceInfoInput = z.infer<typeof updateFinanceInfoSchema>
export type UpdateSettlementInfoInput = z.infer<typeof updateSettlementInfoSchema>
export type UpdateClearanceStatusInput = z.infer<typeof updateClearanceStatusSchema>
export type RequestClearanceInput = z.infer<typeof requestClearanceSchema>
export type ReceiveClearanceInput = z.infer<typeof receiveClearanceSchema>
export type OverviewQuery = z.infer<typeof overviewQuerySchema>
