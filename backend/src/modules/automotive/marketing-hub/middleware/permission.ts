/**
 * Marketing Hub Permission Middleware
 * Permission checking for Marketing Hub routes
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import { ForbiddenError } from '../../../../utils/errors.js'

/**
 * Marketing Hub Permission Constants
 * Granular permissions for all Marketing Hub operations
 */
export const MARKETING_HUB_PERMISSIONS = {
  // Research & Insights
  RESEARCH_READ: 'marketing_hub:research:read',
  RESEARCH_EXECUTE: 'marketing_hub:research:execute',
  INSIGHTS_READ: 'marketing_hub:insights:read',
  INSIGHTS_ACTION: 'marketing_hub:insights:action',

  // Promotions
  PROMOTIONS_READ: 'marketing_hub:promotions:read',
  PROMOTIONS_CREATE: 'marketing_hub:promotions:create',
  PROMOTIONS_EDIT: 'marketing_hub:promotions:edit',
  PROMOTIONS_APPROVE: 'marketing_hub:promotions:approve',
  PROMOTIONS_DELETE: 'marketing_hub:promotions:delete',

  // Creatives
  CREATIVES_READ: 'marketing_hub:creatives:read',
  CREATIVES_GENERATE: 'marketing_hub:creatives:generate',
  CREATIVES_EDIT: 'marketing_hub:creatives:edit',
  CREATIVES_APPROVE: 'marketing_hub:creatives:approve',
  CREATIVES_DELETE: 'marketing_hub:creatives:delete',

  // Campaigns
  CAMPAIGNS_READ: 'marketing_hub:campaigns:read',
  CAMPAIGNS_CREATE: 'marketing_hub:campaigns:create',
  CAMPAIGNS_EDIT: 'marketing_hub:campaigns:edit',
  CAMPAIGNS_LAUNCH: 'marketing_hub:campaigns:launch',
  CAMPAIGNS_DELETE: 'marketing_hub:campaigns:delete',

  // Inquiries
  INQUIRIES_READ: 'marketing_hub:inquiries:read',
  INQUIRIES_RESPOND: 'marketing_hub:inquiries:respond',
  INQUIRIES_ASSIGN: 'marketing_hub:inquiries:assign',

  // Analytics
  ANALYTICS_READ: 'marketing_hub:analytics:read',
  ANALYTICS_EXPORT: 'marketing_hub:analytics:export',

  // Configuration
  CONFIG_READ: 'marketing_hub:config:read',
  CONFIG_EDIT: 'marketing_hub:config:edit',

  // Audience Management
  AUDIENCES_READ: 'marketing_hub:audiences:read',
  AUDIENCES_CREATE: 'marketing_hub:audiences:create',
  AUDIENCES_EDIT: 'marketing_hub:audiences:edit',
  AUDIENCES_DELETE: 'marketing_hub:audiences:delete',
} as const

export type MarketingHubPermission = (typeof MARKETING_HUB_PERMISSIONS)[keyof typeof MARKETING_HUB_PERMISSIONS]

/**
 * Check if user has a Marketing Hub permission
 */
function hasMarketingHubPermission(
  permissions: Record<string, string[]> | undefined,
  permission: MarketingHubPermission
): boolean {
  if (!permissions) return false

  // Parse permission string: "marketing_hub:resource:action"
  const [domain, resource, action] = permission.split(':')

  if (domain !== 'marketing_hub') return false

  // Check if user has this specific permission
  const resourcePermissions = permissions[resource]
  if (!resourcePermissions) return false

  return resourcePermissions.includes(action)
}

/**
 * Require Marketing Hub permission middleware
 * Usage: { preHandler: [authenticate, requireTenant, requireMarketingHubPermission(MARKETING_HUB_PERMISSIONS.CAMPAIGNS_CREATE)] }
 */
export function requireMarketingHubPermission(permission: MarketingHubPermission) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]> | undefined

    if (!hasMarketingHubPermission(permissions, permission)) {
      throw new ForbiddenError(`Missing permission: ${permission}`)
    }
  }
}

/**
 * Require any of the specified Marketing Hub permissions (OR logic)
 */
export function requireAnyMarketingHubPermission(permissionList: MarketingHubPermission[]) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]> | undefined

    const hasAny = permissionList.some((permission) => hasMarketingHubPermission(permissions, permission))

    if (!hasAny) {
      throw new ForbiddenError('Missing required Marketing Hub permission')
    }
  }
}

/**
 * Require all of the specified Marketing Hub permissions (AND logic)
 */
export function requireAllMarketingHubPermissions(permissionList: MarketingHubPermission[]) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required')
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]> | undefined

    for (const permission of permissionList) {
      if (!hasMarketingHubPermission(permissions, permission)) {
        throw new ForbiddenError(`Missing permission: ${permission}`)
      }
    }
  }
}
