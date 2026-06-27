import type { FastifyRequest } from 'fastify'
import { prisma } from '../../config/index.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { NotFoundError, ForbiddenError, BadRequestError } from '../../utils/errors.js'
import { logger } from '../../utils/logger.js'
import type { PersonalizationData } from './campaign.types.js'
import type { CreateEmailTemplateInput, UpdateEmailTemplateInput } from './campaign.schema.js'

/**
 * Build access filter for email templates based on user's scope:
 *
 * - Corporate users (effectiveCorporate): See ALL templates in the tenant
 * - Branch users: See tenant-wide templates (branchId=null) + their branch's templates
 *
 * Templates created by corporate users with branchId=null are visible to everyone.
 * Templates created with a specific branchId are only visible to that branch + corporate.
 */
function buildTemplateAccessFilter(request: FastifyRequest): Record<string, unknown> {
  const tenantId = request.tenant?.id

  // Must have tenant context
  if (!tenantId) {
    throw new ForbiddenError('Tenant context required')
  }

  // If no tenantUser, use tenant-only filter (authenticated but no specific user context)
  if (!request.tenantUser) {
    return { tenantId }
  }

  const { effectiveCorporate, branchIds } = request.tenantUser

  // Corporate users see ALL templates in the tenant
  if (effectiveCorporate) {
    return { tenantId }
  }

  // Branch users see:
  // 1. Tenant-wide templates (branchId = null) - created by corporate for all branches
  // 2. Their branch's templates (branchId IN their assigned branches)
  const orConditions: Record<string, unknown>[] = [
    { branchId: null }, // Tenant-wide templates
  ]

  if (branchIds.length > 0) {
    orConditions.push({
      branchId: branchIds.length === 1 ? branchIds[0] : { in: branchIds },
    })
  }

  return { tenantId, OR: orConditions }
}

export function renderTemplate(template: string, data: PersonalizationData): string {
  let rendered = template

  Object.entries(data).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g')
    rendered = rendered.replace(regex, String(value ?? ''))
  })

  return rendered.replace(/{{[^}]+}}/g, '')
}

export function extractTokens(template: string): string[] {
  const matches = template.match(/{{([^}]+)}}/g) || []
  const tokens = matches.map((match) => match.replace(/{{|}}/g, '').trim())
  return Array.from(new Set(tokens))
}

class EmailTemplateService {
  async create(request: FastifyRequest, input: CreateEmailTemplateInput): Promise<any> {
    const tenantId = request.tenant!.id
    const userId = request.userId!

    const isCorporate = request.tenantUser?.effectiveCorporate ?? false
    const userBranchIds = request.tenantUser?.branchIds ?? []

    // Branch scoping rules:
    // - Corporate users: Can create tenant-wide templates (branchId=null) or branch-specific
    // - Branch users: Must specify a branchId from their assigned branches
    if (!isCorporate) {
      if (!input.branchId) {
        // Branch users cannot create tenant-wide templates
        throw new ForbiddenError('Only corporate users can create tenant-wide templates')
      }
      if (!userBranchIds.includes(input.branchId)) {
        throw new ForbiddenError('You can only create templates for your assigned branches')
      }
    }

    // If specifying a branchId, corporate users can create for any branch
    // Branch users already validated above
    if (input.branchId && !isCorporate && !userBranchIds.includes(input.branchId)) {
      throw new ForbiddenError('You do not have access to this branch')
    }

    // Department scoping (optional, for future use)
    if (input.departmentId && input.branchId && !isCorporate) {
      const hasAccess = request.tenantUser?.branchPositions.some(
        (p) => p.branchId === input.branchId && p.departmentId === input.departmentId
      )
      if (!hasAccess) {
        throw new ForbiddenError('You do not have access to this department at this branch')
      }
    }

    if (input.isDefault) {
      const whereClause: any = { tenantId, isDefault: true }
      if (input.type) whereClause.type = input.type
      await prisma.emailTemplate.updateMany({
        where: whereClause,
        data: { isDefault: false },
      })
    }

    const template = await prisma.emailTemplate.create({
      data: {
        tenantId,
        createdBy: userId,
        name: input.name,
        subject: input.subject,
        description: input.description,
        html: input.html,
        text: input.text,
        json: (input.json || {}) as object,
        branding: (input.branding || {}) as object,
        type: input.type,
        branchId: input.branchId,
        departmentId: input.departmentId,
        isActive: input.isActive ?? true,
        isDefault: input.isDefault ?? false,
      },
      include: {
        branch: true,
        department: true,
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    logger.info({ templateId: template.id, tenantId, userId }, 'Email template created')

    return template
  }

  async update(request: FastifyRequest, id: string, input: UpdateEmailTemplateInput): Promise<any> {
    const tenantId = request.tenant!.id
    const existing = await prisma.emailTemplate.findFirst({ where: { id, tenantId } })

    if (!existing) {
      throw new NotFoundError('Email template not found')
    }

    const accessFilter = buildTemplateAccessFilter(request)
    const hasAccess = await prisma.emailTemplate.findFirst({ where: { id, ...accessFilter } })

    if (!hasAccess) {
      throw new ForbiddenError('You do not have access to this template')
    }

    if (input.branchId !== undefined && input.branchId !== existing.branchId) {
      const hasAccess = request.tenantUser?.branchIds.includes(input.branchId)
      if (!hasAccess && !request.tenantUser?.effectiveCorporate) {
        throw new ForbiddenError('You do not have access to this branch')
      }
    }

    if (input.isDefault) {
      const whereClause: any = { tenantId, isDefault: true, id: { not: id } }
      if (input.type || existing.type) whereClause.type = input.type || existing.type
      await prisma.emailTemplate.updateMany({
        where: whereClause,
        data: { isDefault: false },
      })
    }

    const template = await prisma.emailTemplate.update({
      where: { id },
      data: {
        name: input.name,
        subject: input.subject,
        description: input.description,
        html: input.html,
        text: input.text,
        json: input.json as object | undefined,
        branding: input.branding as object | undefined,
        type: input.type,
        branchId: input.branchId,
        departmentId: input.departmentId,
        isActive: input.isActive,
        isDefault: input.isDefault,
      },
      include: {
        branch: true,
        department: true,
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    logger.info({ templateId: template.id, tenantId }, 'Email template updated')

    return template
  }

  async getById(request: FastifyRequest, id: string): Promise<any> {
    const accessFilter = buildTemplateAccessFilter(request)

    const template = await prisma.emailTemplate.findFirst({
      where: { id, ...accessFilter },
      include: {
        branch: true,
        department: true,
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!template) {
      throw new NotFoundError('Email template not found')
    }

    return template
  }

  async list(
    request: FastifyRequest,
    query: {
      page?: number
      limit?: number
      search?: string
      type?: string
      branchId?: string
      departmentId?: string
      isActive?: boolean
      isDefault?: boolean
    }
  ): Promise<any> {
    const page = query.page || 1
    const limit = Math.min(query.limit || 20, 100)
    const skip = (page - 1) * limit

    const accessFilter = buildTemplateAccessFilter(request)

    const where: any = { ...accessFilter }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { subject: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    if (query.type) {
      where.type = query.type
    }

    if (query.branchId) {
      where.branchId = query.branchId
    }

    if (query.departmentId) {
      where.departmentId = query.departmentId
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive
    }

    if (query.isDefault !== undefined) {
      where.isDefault = query.isDefault
    }

    const [templates, total] = await Promise.all([
      prisma.emailTemplate.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isDefault: 'desc' }, { updatedAt: 'desc' }],
        include: {
          branch: true,
          department: true,
          tenant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      prisma.emailTemplate.count({ where }),
    ])

    return {
      data: templates,
      meta: buildPaginationMeta(total, { page, limit, sortOrder: 'desc' }),
    }
  }

  async delete(request: FastifyRequest, id: string): Promise<void> {
    const accessFilter = buildTemplateAccessFilter(request)

    const template = await prisma.emailTemplate.findFirst({
      where: { id, ...accessFilter },
      include: {
        campaigns: {
          select: { id: true },
          take: 1,
        },
      },
    })

    if (!template) {
      throw new NotFoundError('Email template not found')
    }

    if (template.campaigns.length > 0) {
      throw new BadRequestError('Cannot delete template that is used in campaigns. Deactivate it instead.')
    }

    await prisma.emailTemplate.delete({ where: { id } })

    logger.info({ templateId: id, tenantId: request.tenant!.id }, 'Email template deleted')
  }

  async preview(
    request: FastifyRequest,
    id: string,
    personalizationData?: PersonalizationData
  ): Promise<{
    html: string
    text: string
    subject: string
    tokens: string[]
  }> {
    const template = await this.getById(request, id)

    const sampleData: PersonalizationData = {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      vehicleMake: 'Toyota',
      vehicleModel: 'Camry',
      vehicleYear: 2024,
      branchName: 'Main Dealership',
      branchAddress: '123 Main Street',
      branchPhone: '(555) 123-4567',
      salesRepName: 'Jane Smith',
      ...personalizationData,
    }

    const html = renderTemplate(template.html, sampleData)
    const text = template.text ? renderTemplate(template.text, sampleData) : ''
    const subject = renderTemplate(template.subject, sampleData)

    const tokens = extractTokens(template.html + (template.text || '') + template.subject)

    return { html, text, subject, tokens }
  }

  async duplicate(request: FastifyRequest, id: string, name?: string): Promise<any> {
    const template = await this.getById(request, id)

    const newTemplate = await this.create(request, {
      name: name || `${template.name} (Copy)`,
      subject: template.subject,
      description: template.description || undefined,
      html: template.html,
      text: template.text || undefined,
      json: template.json as any,
      branding: template.branding as any,
      type: template.type || undefined,
      branchId: template.branchId || undefined,
      departmentId: template.departmentId || undefined,
      isActive: template.isActive,
      isDefault: false,
    })

    logger.info({ originalId: id, newId: newTemplate.id, tenantId: request.tenant!.id }, 'Email template duplicated')

    return newTemplate
  }
}

export default new EmailTemplateService()
