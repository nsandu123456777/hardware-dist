import type { FastifyRequest } from 'fastify'
import type { Prisma } from '../../../generated/prisma/client.js'
import { prisma } from '../../../config/index.js'
import { BadRequestError } from '../../../utils/errors.js'
import { logger } from '../../../utils/logger.js'
import {
  DEFAULT_AUTOMOTIVE_PIPELINE_STAGES,
  DEFAULT_AUTOMOTIVE_PIPELINE_FIELDS,
  AUTOMOTIVE_PIPELINE_NAME,
  AUTOMOTIVE_PIPELINE_DESCRIPTION,
} from './constants.js'

interface SetupAutomotiveOptions {
  defaultBranchName?: string
  defaultBranchCode?: string
  createPipeline?: boolean
}

interface RepairResult {
  pipelineCreated: boolean
  pipelineFieldsCreated: number
  stagesCreated: number
  pipelineId: string | null
  issues: string[]
}

// Guard: refuses to run if the tenant has not opted into the automotive vertical.
// Prevents non-automotive client repos (e.g. NSA security) from accidentally
// being seeded with a vehicle-sales pipeline + branch if some upstream caller
// hits /automotive/provisioning/setup. Tenants opt in by setting
// `featureFlags.automotive.enabled = true`.
function assertAutomotiveEnabled(request: FastifyRequest): void {
  const flags = (request.tenant?.featureFlags ?? {}) as Record<string, unknown>
  const automotive = (flags.automotive ?? {}) as Record<string, unknown>
  if (automotive.enabled !== true) {
    throw new BadRequestError(
      'Automotive provisioning is disabled for this tenant. Set featureFlags.automotive.enabled=true to enable.'
    )
  }
}

export class AutomotiveProvisioningService {
  /**
   * Set up automotive infrastructure for a tenant.
   * Creates default branch and vehicle sales pipeline.
   *
   * This is idempotent - if infrastructure already exists, it returns existing data.
   */
  async setupAutomotive(
    request: FastifyRequest,
    options: SetupAutomotiveOptions = {}
  ): Promise<{ branch: any; pipeline: any | null; fieldDefinitions: any[]; alreadySetup: boolean }> {
    assertAutomotiveEnabled(request)
    const tenantId = request.tenant!.id
    const userId = request.userId!

    const { defaultBranchName = 'Main Branch', defaultBranchCode = 'MAIN', createPipeline = true } = options

    // Check if already set up
    const existingBranch = await prisma.branch.findFirst({
      where: { tenantId, deletedAt: null },
    })

    if (existingBranch) {
      // Already set up - return existing data
      const existingPipeline = await prisma.pipeline.findFirst({
        where: { tenantId, name: AUTOMOTIVE_PIPELINE_NAME, deletedAt: null },
        include: { stages: true },
      })

      const fieldDefinitions = existingPipeline
        ? await prisma.pipelineFieldDefinition.findMany({
            where: { pipelineId: existingPipeline.id },
          })
        : []

      return {
        branch: existingBranch,
        pipeline: existingPipeline,
        fieldDefinitions,
        alreadySetup: true,
      }
    }

    logger.info({ tenantId, userId }, 'Setting up automotive infrastructure for tenant')

    // Use transaction to ensure atomicity
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create default branch
      const branch = await tx.branch.create({
        data: {
          tenantId,
          name: defaultBranchName,
          code: defaultBranchCode,
          isActive: true,
          createdBy: userId,
        },
      })

      // 2. Assign current user to branch as primary with General Manager position
      const generalManagerPositionId = '20000000-0007-4000-8000-000000000004'
      await tx.branchStaff.create({
        data: {
          branchId: branch.id,
          userId,
          positionId: generalManagerPositionId,
          isPrimary: true,
          assignedBy: userId,
        },
      })

      // 3. Create automotive pipeline (if requested)
      let pipeline = null
      let fieldDefinitions: any[] = []

      if (createPipeline) {
        // First, unset any existing default pipeline
        await tx.pipeline.updateMany({
          where: { tenantId, isDefault: true },
          data: { isDefault: false },
        })

        // Create new pipeline as default with stages
        pipeline = await tx.pipeline.create({
          data: {
            tenantId,
            name: AUTOMOTIVE_PIPELINE_NAME,
            description: AUTOMOTIVE_PIPELINE_DESCRIPTION,
            isDefault: true,
            isActive: true,
            createdBy: userId,
            stages: {
              create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map((stage) => ({
                name: stage.name,
                probability: stage.probability,
                order: stage.order,
                color: stage.color,
                isWon: stage.isWon || false,
                isLost: stage.isLost || false,
              })),
            },
          },
          include: {
            stages: true,
          },
        })

        logger.info(
          { tenantId, pipelineId: pipeline.id, stageCount: pipeline.stages.length },
          'Automotive pipeline created with stages'
        )

        // 4. Create pipeline field definitions
        fieldDefinitions = await Promise.all(
          DEFAULT_AUTOMOTIVE_PIPELINE_FIELDS.map((field) =>
            tx.pipelineFieldDefinition.create({
              data: {
                pipelineId: pipeline!.id,
                createdBy: userId,
                fieldKey: field.fieldKey,
                name: field.name,
                description: field.description || null,
                fieldType: field.fieldType,
                options: (field.options || []) as Prisma.InputJsonValue,
                isRequired: field.isRequired,
                minValue: field.minValue ?? null,
                maxValue: field.maxValue ?? null,
                maxLength: field.maxLength ?? null,
                order: field.order,
              },
            })
          )
        )

        logger.info(
          { tenantId, pipelineId: pipeline.id, fieldCount: fieldDefinitions.length },
          'Automotive pipeline field definitions created'
        )
      }

      return { branch, pipeline, fieldDefinitions }
    })

    logger.info(
      {
        tenantId,
        branchId: result.branch.id,
        pipelineId: result.pipeline?.id,
        fieldDefinitionCount: result.fieldDefinitions.length,
      },
      'Automotive infrastructure setup complete'
    )

    return { ...result, alreadySetup: false }
  }

  /**
   * Repair provisioning for a tenant that may be missing
   * the pipeline or field definitions.
   *
   * This handles cases where:
   * - Transaction partially failed
   * - Pipeline was manually deleted
   */
  async repairProvisioning(request: FastifyRequest): Promise<RepairResult> {
    assertAutomotiveEnabled(request)
    const tenantId = request.tenant!.id
    const userId = request.userId!

    logger.info({ tenantId, userId }, 'Starting automotive provisioning repair')

    const issues: string[] = []
    let pipelineCreated = false
    let pipelineFieldsCreated = 0
    let stagesCreated = 0
    let pipelineId: string | null = null

    // Use transaction for consistency
    await prisma.$transaction(async (tx) => {
      // 1. Check if "Vehicle Sales" pipeline exists
      let pipeline = await tx.pipeline.findFirst({
        where: {
          tenantId,
          name: AUTOMOTIVE_PIPELINE_NAME,
          deletedAt: null,
        },
        include: {
          stages: true,
          fieldDefinitions: true,
        },
      })

      // 2. Create pipeline if missing
      if (!pipeline) {
        issues.push('Pipeline "Vehicle Sales" was missing - created')

        // Unset any existing default pipeline
        await tx.pipeline.updateMany({
          where: { tenantId, isDefault: true },
          data: { isDefault: false },
        })

        pipeline = await tx.pipeline.create({
          data: {
            tenantId,
            name: AUTOMOTIVE_PIPELINE_NAME,
            description: AUTOMOTIVE_PIPELINE_DESCRIPTION,
            isDefault: true,
            isActive: true,
            createdBy: userId,
            stages: {
              create: DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.map((stage) => ({
                name: stage.name,
                probability: stage.probability,
                order: stage.order,
                color: stage.color,
                isWon: stage.isWon || false,
                isLost: stage.isLost || false,
              })),
            },
          },
          include: {
            stages: true,
            fieldDefinitions: true,
          },
        })

        pipelineCreated = true
        stagesCreated = pipeline.stages.length

        logger.info(
          { tenantId, pipelineId: pipeline.id, stageCount: stagesCreated },
          'Created missing automotive pipeline'
        )
      } else {
        // 3. Check if stages are correct
        if (pipeline.stages.length === 0) {
          issues.push('Pipeline had no stages - created default stages')

          for (const stage of DEFAULT_AUTOMOTIVE_PIPELINE_STAGES) {
            await tx.pipelineStage.create({
              data: {
                pipelineId: pipeline.id,
                name: stage.name,
                probability: stage.probability,
                order: stage.order,
                color: stage.color,
                isWon: stage.isWon || false,
                isLost: stage.isLost || false,
              },
            })
            stagesCreated++
          }
        } else if (pipeline.stages.length < DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.length) {
          issues.push(
            `Pipeline has ${pipeline.stages.length} stages (expected ${DEFAULT_AUTOMOTIVE_PIPELINE_STAGES.length}) - not auto-fixing to preserve customizations`
          )
        }

        // Ensure pipeline is default
        if (!pipeline.isDefault) {
          await tx.pipeline.updateMany({
            where: { tenantId, isDefault: true },
            data: { isDefault: false },
          })
          await tx.pipeline.update({
            where: { id: pipeline.id },
            data: { isDefault: true },
          })
          issues.push('Pipeline was not set as default - fixed')
        }
      }

      pipelineId = pipeline.id

      // 4. Check and create missing field definitions
      const existingFieldKeys = new Set(pipeline.fieldDefinitions.map((f) => f.fieldKey))

      for (const fieldDef of DEFAULT_AUTOMOTIVE_PIPELINE_FIELDS) {
        if (!existingFieldKeys.has(fieldDef.fieldKey)) {
          await tx.pipelineFieldDefinition.create({
            data: {
              pipelineId: pipeline.id,
              createdBy: userId,
              fieldKey: fieldDef.fieldKey,
              name: fieldDef.name,
              description: fieldDef.description || null,
              fieldType: fieldDef.fieldType,
              options: (fieldDef.options || []) as Prisma.InputJsonValue,
              isRequired: fieldDef.isRequired,
              minValue: fieldDef.minValue ?? null,
              maxValue: fieldDef.maxValue ?? null,
              maxLength: fieldDef.maxLength ?? null,
              order: fieldDef.order,
            },
          })
          pipelineFieldsCreated++
          issues.push(`Created missing field definition: ${fieldDef.name}`)
        }
      }
    })

    const result: RepairResult = {
      pipelineCreated,
      pipelineFieldsCreated,
      stagesCreated,
      pipelineId,
      issues,
    }

    logger.info({ tenantId, ...result }, 'Automotive provisioning repair completed')

    return result
  }

  /**
   * Get automotive provisioning status
   */
  async getProvisioningStatus(request: FastifyRequest): Promise<{
    branchCount: number
    defaultBranch: any | null
    automotivePipeline: {
      id: string
      name: string
      isActive: boolean
      isDefault: boolean
      stageCount: number
      fieldDefinitionCount: number
    } | null
  }> {
    const tenantId = request.tenant!.id

    const [branchCount, defaultBranch, automotivePipeline] = await Promise.all([
      prisma.branch.count({ where: { tenantId, deletedAt: null } }),
      prisma.branch.findFirst({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, code: true },
      }),
      prisma.pipeline.findFirst({
        where: { tenantId, name: AUTOMOTIVE_PIPELINE_NAME, deletedAt: null },
        select: {
          id: true,
          name: true,
          isActive: true,
          isDefault: true,
          _count: {
            select: {
              stages: true,
              fieldDefinitions: true,
            },
          },
        },
      }),
    ])

    return {
      branchCount,
      defaultBranch,
      automotivePipeline: automotivePipeline
        ? {
            id: automotivePipeline.id,
            name: automotivePipeline.name,
            isActive: automotivePipeline.isActive,
            isDefault: automotivePipeline.isDefault,
            stageCount: automotivePipeline._count.stages,
            fieldDefinitionCount: automotivePipeline._count.fieldDefinitions,
          }
        : null,
    }
  }
}
