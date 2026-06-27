import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { TenantService } from './tenant.service.js'
import { TenantController } from './tenant.controller.js'
import { tenantProvisioningService } from './tenant.provisioning.service.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'

export default async function tenantRoutes(app: FastifyInstance) {
  const tenantService = new TenantService()
  const tenantController = new TenantController(tenantService)

  // Protected route - no tenant required
  // Used for tenant switcher - list all tenants user has access to
  app.get('/available', {
    preHandler: [authenticate],
    handler: tenantController.getAvailableTenants.bind(tenantController),
  })

  // Protected routes - require tenant context
  app.get('/current', {
    preHandler: [authenticate, requireTenant],
    handler: tenantController.getCurrentTenant.bind(tenantController),
  })

  app.patch('/current', {
    preHandler: [authenticate, requireTenant],
    handler: tenantController.updateTenant.bind(tenantController),
  })

  app.get('/current/members', {
    preHandler: [authenticate, requireTenant],
    handler: tenantController.getTenantMembers.bind(tenantController),
  })

  app.post('/current/invite', {
    preHandler: [authenticate, requireTenant],
    handler: tenantController.inviteUser.bind(tenantController),
  })

  // Member management routes
  app.patch('/current/members/:userId', {
    preHandler: [authenticate, requireTenant],
    handler: tenantController.updateMemberRole.bind(tenantController),
  })

  app.delete('/current/members/:userId', {
    preHandler: [authenticate, requireTenant],
    handler: tenantController.removeMember.bind(tenantController),
  })

  // Provisioning status and retry endpoints
  app.get(
    '/current/provisioning-status',
    {
      preHandler: [authenticate, requireTenant],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { tenantId } = request as any
      const status = await tenantProvisioningService.getProvisioningStatus(tenantId)
      return reply.send(status)
    }
  )

  app.post(
    '/current/retry-provisioning',
    {
      preHandler: [authenticate, requireTenant],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { tenantId, tenantUser } = request as any

      // Only owners can retry provisioning
      if (!tenantUser?.isOwner) {
        return reply.status(403).send({
          error: 'Forbidden',
          message: 'Only tenant owners can retry provisioning',
        })
      }

      const result = await tenantProvisioningService.retryProvisioning(tenantId)

      if (!result.success) {
        return reply.status(500).send({
          error: 'Provisioning failed',
          message: result.error,
        })
      }

      return reply.send({
        success: true,
        chatwootAccountId: result.chatwootAccountId,
      })
    }
  )
}
