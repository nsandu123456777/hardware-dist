import type { Prisma } from '../../generated/prisma/client.js'
import { prisma } from '../../config/index.js'
import { NotFoundError } from '../../utils/errors.js'
import type { FilterRule, FilterGroup, SmartFolderFilter } from './filter.schema.js'

/**
 * Service for executing smart folder filter queries.
 * Converts react-querybuilder filter structure into Prisma where clauses.
 */
export class SmartFilterService {
  /**
   * Build a Prisma where clause from a filter rule or group.
   * Always wraps in tenant isolation to prevent data leakage.
   */
  buildConversationWhere(filter: SmartFolderFilter, tenantId: string): Prisma.ConversationWhereInput {
    const userFilter = this.buildFilterClause(filter)

    // CRITICAL: Always wrap in tenantId scope for multi-tenant isolation
    return {
      tenantId,
      AND: [userFilter],
    }
  }

  /**
   * Recursively build filter clause from rules and groups.
   */
  private buildFilterClause(ruleOrGroup: FilterRule | FilterGroup): Prisma.ConversationWhereInput {
    if ('field' in ruleOrGroup) {
      // It's a FilterRule - convert to Prisma condition
      return this.buildRuleCondition(ruleOrGroup)
    } else {
      // It's a FilterGroup - recursively process rules
      const group = ruleOrGroup
      const conditions = group.rules.map((rule) => this.buildFilterClause(rule))

      let clause: Prisma.ConversationWhereInput

      if (group.combinator === 'and') {
        clause = { AND: conditions }
      } else {
        clause = { OR: conditions }
      }

      // Apply NOT if specified
      if (group.not) {
        clause = { NOT: clause }
      }

      return clause
    }
  }

  /**
   * Build Prisma condition from a single filter rule.
   */
  private buildRuleCondition(rule: FilterRule): Prisma.ConversationWhereInput {
    const { field, operator, value } = rule

    // Map field to Prisma path
    const fieldPath = this.getFieldPath(field)

    // Map operator to Prisma condition
    const condition = this.buildOperatorCondition(operator, value)

    // Build nested object for relation fields
    return this.buildNestedCondition(fieldPath, condition)
  }

  /**
   * Get Prisma field path from filter field name.
   * Handles relation traversal (e.g., "contact.groups.id" -> ["contact", "groups", "id"])
   */
  private getFieldPath(field: string): string[] {
    return field.split('.')
  }

  /**
   * Build Prisma operator condition.
   */
  private buildOperatorCondition(operator: string, value: any): Record<string, any> {
    switch (operator) {
      case '=':
        return { equals: value }
      case '!=':
        return { not: value }
      case '<':
        return { lt: value }
      case '>':
        return { gt: value }
      case '<=':
        return { lte: value }
      case '>=':
        return { gte: value }
      case 'contains':
        return { contains: value, mode: 'insensitive' as const }
      case 'beginsWith':
        return { startsWith: value, mode: 'insensitive' as const }
      case 'endsWith':
        return { endsWith: value, mode: 'insensitive' as const }
      case 'null':
        return { equals: null }
      case 'notNull':
        return { not: null }
      case 'in':
        return { in: Array.isArray(value) ? value : [value] }
      case 'notIn':
        return { notIn: Array.isArray(value) ? value : [value] }
      case 'between':
        // Expect value to be [min, max]
        if (Array.isArray(value) && value.length === 2) {
          return { gte: value[0], lte: value[1] }
        }
        throw new Error('between operator requires array of [min, max]')
      case 'notBetween':
        // NOT (x >= min AND x <= max) = (x < min OR x > max)
        if (Array.isArray(value) && value.length === 2) {
          return { OR: [{ lt: value[0] }, { gt: value[1] }] }
        }
        throw new Error('notBetween operator requires array of [min, max]')
      default:
        throw new Error(`Unsupported operator: ${operator}`)
    }
  }

  /**
   * Build nested condition for relation fields.
   * Examples:
   * - ["status"] -> { status: condition }
   * - ["contact", "groups", "id"] -> { contact: { groups: { some: { id: condition } } } }
   */
  private buildNestedCondition(fieldPath: string[], condition: Record<string, any>): Prisma.ConversationWhereInput {
    if (fieldPath.length === 1) {
      // Direct field
      return { [fieldPath[0]]: condition } as Prisma.ConversationWhereInput
    }

    // Relation field - build nested structure
    const [current, ...rest] = fieldPath

    // Special handling for many-to-many relations
    if (this.isArrayRelation(current, rest[0])) {
      // Use 'some' for array relations (e.g., contact.groups, tags)
      return {
        [current]: {
          [rest[0]]: {
            some: this.buildNestedCondition(rest.slice(1), condition),
          },
        },
      } as Prisma.ConversationWhereInput
    }

    // Regular one-to-one/many-to-one relation
    return {
      [current]: this.buildNestedCondition(rest, condition),
    } as Prisma.ConversationWhereInput
  }

  /**
   * Check if a field path represents an array relation.
   */
  private isArrayRelation(parent: string, field: string): boolean {
    // Known array relations
    const arrayRelations: Record<string, Set<string>> = {
      contact: new Set(['groupMemberships']),
      conversation: new Set(['tags', 'folders']),
    }

    return arrayRelations[parent]?.has(field) ?? false
  }

  /**
   * Execute a smart folder query and return matching conversations.
   */
  async executeSmartFolderQuery(
    folderId: string,
    tenantId: string,
    options: {
      skip?: number | string
      take?: number | string
      orderBy?: Prisma.ConversationOrderByWithRelationInput
    } = {}
  ) {
    // Ensure skip and take are integers (query params come as strings)
    const skip = typeof options.skip === 'string' ? parseInt(options.skip, 10) : (options.skip ?? 0)
    const take = typeof options.take === 'string' ? parseInt(options.take, 10) : (options.take ?? 50)
    const orderBy = options.orderBy ?? { lastMessageAt: 'desc' as const }

    // Load folder
    const folder = await prisma.inboxFolder.findFirst({
      where: {
        id: folderId,
        tenantId,
        deletedAt: null,
      },
    })

    if (!folder) {
      throw new NotFoundError('Inbox folder', folderId)
    }

    // Check if it's a smart folder
    if (folder.type !== 'smart') {
      throw new Error('Folder is not a smart folder')
    }

    // Check if filter criteria exists
    if (!folder.filterCriteria) {
      throw new Error('Smart folder has no filter criteria')
    }

    // Parse filter criteria
    const filter = folder.filterCriteria as SmartFolderFilter

    // Build where clause
    const where = this.buildConversationWhere(filter, tenantId)

    // Execute query with includes
    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          contact: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phone: true,
              lifecycleStage: true,
              leadScore: true,
              groupMemberships: {
                where: { group: { deletedAt: null } },
                select: {
                  group: {
                    select: { id: true, name: true, color: true },
                  },
                },
              },
            },
          },
          assignee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              content: true,
              direction: true,
              createdAt: true,
            },
          },
          tags: {
            select: {
              tag: {
                select: { id: true, name: true, color: true },
              },
            },
          },
          folders: {
            select: {
              folder: {
                select: { id: true, name: true, color: true },
              },
            },
          },
          // Include automotive context for AI classification data
          automotiveContext: {
            select: {
              inquiryType: true,
              confidence: true,
              hasTradeIn: true,
              wantsTestDrive: true,
              interestedMake: true,
              interestedModel: true,
            },
          },
        },
      }),
      prisma.conversation.count({ where }),
    ])

    return {
      conversations: conversations.map((conv: any) => ({
        ...conv,
        contact: conv.contact
          ? {
              ...conv.contact,
              groups: conv.contact.groupMemberships.map((gm: any) => gm.group),
            }
          : null,
        tags: conv.tags.map((t: any) => t.tag),
        folders: conv.folders.map((f: any) => f.folder),
      })),
      total,
      skip,
      take,
    }
  }
}
