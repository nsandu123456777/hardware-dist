import type { FastifyInstance } from 'fastify'
import { RoleService } from './role.service.js'
import { RoleController } from './role.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function roleRoutes(app: FastifyInstance) {
  const roleService = new RoleService()
  const roleController = new RoleController(roleService)

  // All routes require authentication and tenant context
  // GET routes need 'read' permission on roles
  // Mutation routes need appropriate permissions

  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('roles', 'read')],
    handler: roleController.listRoles.bind(roleController),
  })

  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('roles', 'read')],
    handler: roleController.getRole.bind(roleController),
  })

  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('roles', 'create')],
    handler: roleController.createRole.bind(roleController),
  })

  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('roles', 'update')],
    handler: roleController.updateRole.bind(roleController),
  })

  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('roles', 'delete')],
    handler: roleController.deleteRole.bind(roleController),
  })
}
