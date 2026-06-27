import { z } from 'zod'
import { TestDriveStatus } from '../../../generated/prisma/client.js'

// Enums
const testDriveStatusEnum = z.nativeEnum(TestDriveStatus)

export const createTestDriveSchema = z.object({
  branchId: z.string().uuid(),
  vehicleId: z.string().uuid(),

  // Booking details
  startTime: z.coerce.date(),
  duration: z.number().int().min(15).max(240).default(60), // 15 mins to 4 hours

  // Customer info
  contactId: z.string().uuid().optional(),
  guestName: z.string().min(1).max(255),
  guestEmail: z.string().email(),
  guestPhone: z.string().max(50).optional(),
  guestNotes: z.string().max(1000).optional(),

  // Assignment
  salesRepId: z.string().uuid().optional(),
  dealId: z.string().uuid().optional(),

  // Notes
  internalNotes: z.string().max(2000).optional(),
})

export const updateTestDriveSchema = createTestDriveSchema.partial().extend({
  status: testDriveStatusEnum.optional(),
  outcome: z.string().max(500).optional(),
})

export const listTestDriveQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  branchId: z.string().uuid().optional(),
  vehicleId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  salesRepId: z.string().uuid().optional(),
  status: z.union([testDriveStatusEnum, z.array(testDriveStatusEnum)]).optional(),
  startDate: z.coerce.date().optional(), // Filter by date range
  endDate: z.coerce.date().optional(),
  sortBy: z.enum(['startTime', 'createdAt', 'guestName']).default('startTime'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
})

export const completeTestDriveSchema = z.object({
  outcome: z.string().max(500).optional(),
  createDeal: z.boolean().default(false), // Optionally create a deal from test drive
})

export const cancelTestDriveSchema = z.object({
  reason: z.string().min(1).max(500),
})

export const rescheduleTestDriveSchema = z.object({
  startTime: z.coerce.date(),
  duration: z.number().int().min(15).max(240).optional(),
  salesRepId: z.string().uuid().optional(),
})

// Public booking schemas (for customer self-service)
export const publicBookTestDriveSchema = z.object({
  vehicleId: z.string().uuid(),
  startTime: z.coerce.date(),
  guestName: z.string().min(1).max(255),
  guestEmail: z.string().email(),
  guestPhone: z.string().max(50).optional(),
  guestNotes: z.string().max(1000).optional(),
})

export const getAvailableSlotsSchema = z.object({
  vehicleId: z.string().uuid(),
  date: z.coerce.date(),
  duration: z.number().int().min(15).max(240).default(60),
})

export type CreateTestDriveInput = z.infer<typeof createTestDriveSchema>
export type UpdateTestDriveInput = z.infer<typeof updateTestDriveSchema>
export type ListTestDriveQuery = z.infer<typeof listTestDriveQuerySchema>
export type CompleteTestDriveInput = z.infer<typeof completeTestDriveSchema>
export type CancelTestDriveInput = z.infer<typeof cancelTestDriveSchema>
export type RescheduleTestDriveInput = z.infer<typeof rescheduleTestDriveSchema>
export type PublicBookTestDriveInput = z.infer<typeof publicBookTestDriveSchema>
export type GetAvailableSlotsInput = z.infer<typeof getAvailableSlotsSchema>
