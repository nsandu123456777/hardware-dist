import type { FastifyRequest } from 'fastify'
import type { CrmCustomFieldType as PrismaCrmCustomFieldType, Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError, ConflictError } from '../../utils/errors.js'
import type {
  CreatePipelineFieldInput,
  UpdatePipelineFieldInput,
  PipelineFieldResponse,
  PipelineFieldValidationResult,
  PipelineFieldType,
} from './pipeline-field.schema.js'

/**
 * Convert database record to API response format
 */
function toPipelineFieldResponse(field: {
  id: string
  pipelineId: string
  fieldKey: string
  name: string
  description: string | null
  fieldType: PrismaCrmCustomFieldType
  options: unknown
  isRequired: boolean
  minValue: number | null
  maxValue: number | null
  maxLength: number | null
  isActive: boolean
  order: number
  createdBy: string | null
  createdAt: Date
  updatedAt: Date
  creator?: {
    id: string
    firstName: string
    lastName: string
  } | null
}): PipelineFieldResponse {
  return {
    id: field.id,
    pipelineId: field.pipelineId,
    fieldKey: field.fieldKey,
    name: field.name,
    description: field.description,
    fieldType: field.fieldType as PipelineFieldType,
    options: (field.options as string[] | null) || null,
    isRequired: field.isRequired,
    minValue: field.minValue,
    maxValue: field.maxValue,
    maxLength: field.maxLength,
    isActive: field.isActive,
    order: field.order,
    createdBy: field.createdBy,
    createdAt: field.createdAt,
    updatedAt: field.updatedAt,
    creator: field.creator || null,
  }
}

class PipelineFieldService {
  /**
   * Verify pipeline exists and belongs to tenant
   */
  private async verifyPipeline(tenantId: string, pipelineId: string): Promise<void> {
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, tenantId, deletedAt: null },
    })

    if (!pipeline) {
      throw new NotFoundError('Pipeline not found')
    }
  }

  /**
   * List all field definitions for a pipeline
   */
  async list(request: FastifyRequest, pipelineId: string, includeInactive = false): Promise<PipelineFieldResponse[]> {
    const tenantId = request.tenant!.id

    await this.verifyPipeline(tenantId, pipelineId)

    const fields = await prisma.pipelineFieldDefinition.findMany({
      where: {
        pipelineId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: { order: 'asc' },
    })

    return fields.map(toPipelineFieldResponse)
  }

  /**
   * Get a single field definition by ID
   */
  async getById(request: FastifyRequest, pipelineId: string, fieldId: string): Promise<PipelineFieldResponse> {
    const tenantId = request.tenant!.id

    await this.verifyPipeline(tenantId, pipelineId)

    const field = await prisma.pipelineFieldDefinition.findFirst({
      where: {
        id: fieldId,
        pipelineId,
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    if (!field) {
      throw new NotFoundError('Pipeline field not found')
    }

    return toPipelineFieldResponse(field)
  }

  /**
   * Create a new field definition for a pipeline
   */
  async create(
    request: FastifyRequest,
    pipelineId: string,
    input: CreatePipelineFieldInput
  ): Promise<PipelineFieldResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    await this.verifyPipeline(tenantId, pipelineId)

    // Check for duplicate fieldKey in this pipeline
    const existing = await prisma.pipelineFieldDefinition.findFirst({
      where: {
        pipelineId,
        fieldKey: input.fieldKey,
      },
    })

    if (existing) {
      throw new ConflictError(`A field with key "${input.fieldKey}" already exists in this pipeline`)
    }

    // Get max order for this pipeline
    const maxOrderResult = await prisma.pipelineFieldDefinition.aggregate({
      where: { pipelineId },
      _max: { order: true },
    })
    const nextOrder = (maxOrderResult._max.order ?? -1) + 1

    const field = await prisma.pipelineFieldDefinition.create({
      data: {
        pipelineId,
        createdBy: userId,
        fieldKey: input.fieldKey,
        name: input.name,
        description: input.description,
        fieldType: input.fieldType as PrismaCrmCustomFieldType,
        options: (input.options || []) as Prisma.InputJsonValue,
        isRequired: input.isRequired ?? false,
        minValue: input.minValue ?? null,
        maxValue: input.maxValue ?? null,
        maxLength: input.maxLength ?? null,
        order: input.order ?? nextOrder,
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    return toPipelineFieldResponse(field)
  }

  /**
   * Update a field definition
   */
  async update(
    request: FastifyRequest,
    pipelineId: string,
    fieldId: string,
    input: UpdatePipelineFieldInput
  ): Promise<PipelineFieldResponse> {
    // Verify field exists
    await this.getById(request, pipelineId, fieldId)

    const field = await prisma.pipelineFieldDefinition.update({
      where: { id: fieldId },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.fieldType !== undefined && { fieldType: input.fieldType as PrismaCrmCustomFieldType }),
        ...(input.options !== undefined && { options: (input.options || []) as Prisma.InputJsonValue }),
        ...(input.isRequired !== undefined && { isRequired: input.isRequired }),
        ...(input.minValue !== undefined && { minValue: input.minValue }),
        ...(input.maxValue !== undefined && { maxValue: input.maxValue }),
        ...(input.maxLength !== undefined && { maxLength: input.maxLength }),
        ...(input.isActive !== undefined && { isActive: input.isActive }),
        ...(input.order !== undefined && { order: input.order }),
      },
      include: {
        creator: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    })

    return toPipelineFieldResponse(field)
  }

  /**
   * Delete a field definition
   * Note: This doesn't delete the values from deal.pipelineFields JSON
   */
  async delete(request: FastifyRequest, pipelineId: string, fieldId: string): Promise<void> {
    // Verify field exists
    await this.getById(request, pipelineId, fieldId)

    await prisma.pipelineFieldDefinition.delete({
      where: { id: fieldId },
    })
  }

  /**
   * Reorder fields within a pipeline
   */
  async reorder(request: FastifyRequest, pipelineId: string, fieldIds: string[]): Promise<PipelineFieldResponse[]> {
    const tenantId = request.tenant!.id

    await this.verifyPipeline(tenantId, pipelineId)

    // Verify all fields belong to this pipeline
    const fields = await prisma.pipelineFieldDefinition.findMany({
      where: {
        id: { in: fieldIds },
        pipelineId,
      },
    })

    if (fields.length !== fieldIds.length) {
      throw new BadRequestError('Some fields not found or do not belong to this pipeline')
    }

    // Update order for each field in a transaction
    await prisma.$transaction(
      fieldIds.map((id, index) =>
        prisma.pipelineFieldDefinition.update({
          where: { id },
          data: { order: index },
        })
      )
    )

    return this.list(request, pipelineId, true)
  }

  /**
   * Validate pipeline field values against definitions
   * Called before saving Deal with pipeline fields
   */
  async validateValues(
    request: FastifyRequest,
    pipelineId: string,
    values: Record<string, unknown>
  ): Promise<PipelineFieldValidationResult> {
    const definitions = await this.list(request, pipelineId, false)
    const errors: Record<string, string> = {}

    for (const def of definitions) {
      const value = values[def.fieldKey]
      const hasValue = value !== undefined && value !== null && value !== ''

      // Check required
      if (def.isRequired && !hasValue) {
        errors[def.fieldKey] = `${def.name} is required`
        continue
      }

      // Skip validation if no value and not required
      if (!hasValue) continue

      // Type-specific validation
      switch (def.fieldType) {
        case 'text':
        case 'long_text':
          if (typeof value !== 'string') {
            errors[def.fieldKey] = `${def.name} must be text`
          } else if (def.maxLength && value.length > def.maxLength) {
            errors[def.fieldKey] = `${def.name} must be at most ${def.maxLength} characters`
          }
          break

        case 'number':
        case 'currency':
          if (typeof value !== 'number' || isNaN(value)) {
            errors[def.fieldKey] = `${def.name} must be a number`
          } else {
            if (def.minValue !== null && value < def.minValue) {
              errors[def.fieldKey] = `${def.name} must be at least ${def.minValue}`
            }
            if (def.maxValue !== null && value > def.maxValue) {
              errors[def.fieldKey] = `${def.name} must be at most ${def.maxValue}`
            }
          }
          break

        case 'date':
        case 'datetime':
          if (typeof value !== 'string' || isNaN(Date.parse(value))) {
            errors[def.fieldKey] = `${def.name} must be a valid date`
          }
          break

        case 'single_select': {
          const options = def.options || []
          if (!options.includes(value as string)) {
            errors[def.fieldKey] = `${def.name} must be one of: ${options.join(', ')}`
          }
          break
        }

        case 'multi_select': {
          const multiOptions = def.options || []
          if (!Array.isArray(value)) {
            errors[def.fieldKey] = `${def.name} must be an array`
          } else if (!value.every((v: unknown) => typeof v === 'string' && multiOptions.includes(v))) {
            errors[def.fieldKey] = `${def.name} contains invalid options`
          }
          break
        }

        case 'checkbox':
          if (typeof value !== 'boolean') {
            errors[def.fieldKey] = `${def.name} must be true or false`
          }
          break

        case 'url':
          if (typeof value !== 'string') {
            errors[def.fieldKey] = `${def.name} must be text`
          } else {
            try {
              new URL(value)
            } catch {
              errors[def.fieldKey] = `${def.name} must be a valid URL`
            }
          }
          break

        case 'email':
          if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            errors[def.fieldKey] = `${def.name} must be a valid email`
          }
          break

        case 'phone':
          if (typeof value !== 'string') {
            errors[def.fieldKey] = `${def.name} must be text`
          }
          break
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    }
  }
}

export const pipelineFieldService = new PipelineFieldService()
