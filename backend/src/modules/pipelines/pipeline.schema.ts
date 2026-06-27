import { z } from 'zod'

// Stage schema for creating/updating
export const stageSchema = z.object({
  name: z.string().min(1, 'Stage name is required').max(100),
  order: z.number().int().min(0).optional(),
  probability: z.number().int().min(0).max(100).optional().default(0),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format')
    .optional()
    .default('#6b7280'),
  isWon: z.boolean().optional().default(false),
  isLost: z.boolean().optional().default(false),
})

// Create pipeline schema
export const createPipelineSchema = z.object({
  name: z.string().min(1, 'Pipeline name is required').max(200),
  description: z.string().max(1000).optional().nullable(),
  isDefault: z.boolean().optional().default(false),
  stages: z.array(stageSchema).min(1, 'At least one stage is required'),
})

// Update pipeline schema
export const updatePipelineSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional().nullable(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

// Add stage schema
export const addStageSchema = z.object({
  name: z.string().min(1, 'Stage name is required').max(100),
  order: z.number().int().min(0).optional(),
  probability: z.number().int().min(0).max(100).optional().default(0),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format')
    .optional()
    .default('#6b7280'),
  isWon: z.boolean().optional().default(false),
  isLost: z.boolean().optional().default(false),
})

// Update stage schema
export const updateStageSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  order: z.number().int().min(0).optional(),
  probability: z.number().int().min(0).max(100).optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid color format')
    .optional(),
})

// Reorder stages schema
export const reorderStagesSchema = z.object({
  stageIds: z.array(z.string().uuid()).min(1),
})

// Types
export type CreatePipelineInput = z.infer<typeof createPipelineSchema>
export type UpdatePipelineInput = z.infer<typeof updatePipelineSchema>
export type AddStageInput = z.infer<typeof addStageSchema>
export type UpdateStageInput = z.infer<typeof updateStageSchema>
export type ReorderStagesInput = z.infer<typeof reorderStagesSchema>

// Response types
export interface StageResponse {
  id: string
  name: string
  order: number
  probability: number
  color: string
  isWon: boolean
  isLost: boolean
  createdAt: Date
  updatedAt: Date
}

export interface PipelineResponse {
  id: string
  name: string
  description: string | null
  isDefault: boolean
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  stages?: StageResponse[]
}

export interface PipelineWithStatsResponse extends PipelineResponse {
  dealsCount: number
  totalValue: number
}

export interface StageWithStatsResponse extends StageResponse {
  dealsCount: number
  totalValue: number
}

export interface PipelineDetailResponse {
  pipeline: PipelineResponse
  stages: StageWithStatsResponse[]
  summary: {
    totalDeals: number
    totalValue: number
    weightedValue: number
  }
}
