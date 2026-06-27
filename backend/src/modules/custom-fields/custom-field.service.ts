import type { FastifyRequest } from 'fastify'
import type {
  CrmEntityType as PrismaCrmEntityType,
  CrmCustomFieldType as PrismaCrmCustomFieldType,
  Prisma,
} from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError, BadRequestError, ConflictError } from '../../utils/errors.js'
import type {
  CreateCustomFieldInput,
  UpdateCustomFieldInput,
  CustomFieldResponse,
  CustomFieldValidationResult,
  CrmEntityType,
  CrmCustomFieldType,
} from './custom-field.schema.js'

/**
 * Convert database record to API response format
 */
function toCustomFieldResponse(field: {
  id: string
  tenantId: string
  entityType: PrismaCrmEntityType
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
}): CustomFieldResponse {
  return {
    id: field.id,
    tenantId: field.tenantId,
    entityType: field.entityType as CrmEntityType,
    fieldKey: field.fieldKey,
    name: field.name,
    description: field.description,
    fieldType: field.fieldType as CrmCustomFieldType,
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

class CustomFieldService {
  /**
   * List all custom field definitions for an entity type
   */
  async list(
    request: FastifyRequest,
    entityType: CrmEntityType,
    includeInactive = false
  ): Promise<CustomFieldResponse[]> {
    const tenantId = request.tenant!.id

    const fields = await prisma.crmCustomFieldDefinition.findMany({
      where: {
        tenantId,
        entityType: entityType as PrismaCrmEntityType,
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

    return fields.map(toCustomFieldResponse)
  }

  /**
   * Get a single custom field definition by ID
   */
  async getById(request: FastifyRequest, id: string): Promise<CustomFieldResponse> {
    const tenantId = request.tenant!.id

    const field = await prisma.crmCustomFieldDefinition.findFirst({
      where: {
        id,
        tenantId,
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
      throw new NotFoundError('Custom field not found')
    }

    return toCustomFieldResponse(field)
  }

  /**
   * Create a new custom field definition
   */
  async create(request: FastifyRequest, input: CreateCustomFieldInput): Promise<CustomFieldResponse> {
    const tenantId = request.tenant!.id
    const userId = request.user!.userId

    // Check for duplicate fieldKey
    const existing = await prisma.crmCustomFieldDefinition.findFirst({
      where: {
        tenantId,
        entityType: input.entityType as PrismaCrmEntityType,
        fieldKey: input.fieldKey,
      },
    })

    if (existing) {
      throw new ConflictError(`A field with key "${input.fieldKey}" already exists for ${input.entityType}`)
    }

    // Get max order for this entity type
    const maxOrderResult = await prisma.crmCustomFieldDefinition.aggregate({
      where: {
        tenantId,
        entityType: input.entityType as PrismaCrmEntityType,
      },
      _max: { order: true },
    })
    const nextOrder = (maxOrderResult._max.order ?? -1) + 1

    const field = await prisma.crmCustomFieldDefinition.create({
      data: {
        tenantId,
        createdBy: userId,
        entityType: input.entityType as PrismaCrmEntityType,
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

    return toCustomFieldResponse(field)
  }

  /**
   * Update a custom field definition
   */
  async update(request: FastifyRequest, id: string, input: UpdateCustomFieldInput): Promise<CustomFieldResponse> {
    // Verify field exists and belongs to tenant
    await this.getById(request, id)

    const field = await prisma.crmCustomFieldDefinition.update({
      where: { id },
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

    return toCustomFieldResponse(field)
  }

  /**
   * Delete a custom field definition
   * Note: This doesn't delete the values from entity customFields JSON
   */
  async delete(request: FastifyRequest, id: string): Promise<void> {
    // Verify field exists and belongs to tenant
    await this.getById(request, id)

    await prisma.crmCustomFieldDefinition.delete({
      where: { id },
    })
  }

  /**
   * Reorder custom fields for an entity type
   */
  async reorder(
    request: FastifyRequest,
    entityType: CrmEntityType,
    fieldIds: string[]
  ): Promise<CustomFieldResponse[]> {
    const tenantId = request.tenant!.id

    // Verify all fields belong to tenant and entity type
    const fields = await prisma.crmCustomFieldDefinition.findMany({
      where: {
        id: { in: fieldIds },
        tenantId,
        entityType: entityType as PrismaCrmEntityType,
      },
    })

    if (fields.length !== fieldIds.length) {
      throw new BadRequestError('Some fields not found or do not belong to this entity type')
    }

    // Update order for each field in a transaction
    await prisma.$transaction(
      fieldIds.map((id, index) =>
        prisma.crmCustomFieldDefinition.update({
          where: { id },
          data: { order: index },
        })
      )
    )

    return this.list(request, entityType, true)
  }

  /**
   * Validate custom field values against definitions
   * Called before saving Contact/Deal/Company
   */
  async validateValues(
    request: FastifyRequest,
    entityType: CrmEntityType,
    values: Record<string, unknown>
  ): Promise<CustomFieldValidationResult> {
    const definitions = await this.list(request, entityType, false)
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

export const customFieldService = new CustomFieldService()
