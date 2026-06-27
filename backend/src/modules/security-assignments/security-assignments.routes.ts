import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { SecurityAssignmentsService } from './security-assignments.service.js'
import { SecurityAssignmentsController } from './security-assignments.controller.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { firearmService } from '../firearms/firearm.service.js'
import { allocateFirearmSchema } from '../firearms/firearm.schema.js'
import { success, badRequest } from '../../utils/response.js'

// We split the assignment surface across two route trees mounted from
// security.routes.ts:
//
//   /security/deals/:dealId/assignments       — list + create (nested)
//   /security/assignments/:id                  — get/update/delete (flat)
//   /security/assignments/calendar             — calendar range query
//   /security/contractors/:id/availability     — overlap query for dialog
//
// All routes require auth + tenant context (applied at the parent level in
// security.routes.ts). Permissions use the existing 'deals' resource for
// nested/calendar routes and 'contacts' for the contractor availability
// route (contractors are stored as Contacts).

const buildController = () => {
  const service = new SecurityAssignmentsService()
  return new SecurityAssignmentsController(service)
}

/** Routes nested under /security/deals/:dealId/assignments. */
export async function dealAssignmentsRoutes(app: FastifyInstance) {
  const controller = buildController()

  app.get('/', {
    preHandler: [requirePermission('deals', 'read')],
    handler: controller.listForDeal.bind(controller),
  })

  app.post('/', {
    preHandler: [requirePermission('deals', 'update')],
    handler: controller.createForDeal.bind(controller),
  })

  // Per-role staffing progress for the job (X of Y per role + canAdvanceToStaffed).
  app.get('/staffing', {
    preHandler: [requirePermission('deals', 'read')],
    handler: controller.staffing.bind(controller),
  })

  // R.12 — allocate a firearm to an armed assignment
  app.post('/:assignmentId/allocate-firearm', {
    preHandler: [requirePermission('deals', 'update')],
    handler: async (
      request: FastifyRequest<{ Params: { dealId: string; assignmentId: string } }>,
      reply: FastifyReply
    ) => {
      const parsed = allocateFirearmSchema.safeParse(request.body)
      if (!parsed.success) return badRequest(reply, 'Validation failed', parsed.error.format())
      const { dealId, assignmentId } = request.params
      const allocation = await firearmService.allocateToAssignment(request, dealId, assignmentId, parsed.data)
      return success(reply, { allocation })
    },
  })

  // R.12 — return/deallocate the firearm on an assignment
  app.delete('/:assignmentId/allocate-firearm', {
    preHandler: [requirePermission('deals', 'update')],
    handler: async (
      request: FastifyRequest<{ Params: { dealId: string; assignmentId: string } }>,
      reply: FastifyReply
    ) => {
      const { dealId, assignmentId } = request.params
      await firearmService.deallocateFromAssignment(request, dealId, assignmentId)
      return success(reply, { deallocated: true })
    },
  })
}

/** Routes mounted under /security/assignments. */
export async function assignmentsRoutes(app: FastifyInstance) {
  const controller = buildController()

  // Calendar must come before /:id so the literal segment wins the match.
  app.get('/calendar', {
    preHandler: [requirePermission('deals', 'read')],
    handler: controller.calendar.bind(controller),
  })

  app.get('/calendar/summary', {
    preHandler: [requirePermission('deals', 'read')],
    handler: controller.calendarSummary.bind(controller),
  })

  app.patch('/:id', {
    preHandler: [requirePermission('deals', 'update')],
    handler: controller.update.bind(controller),
  })

  app.delete('/:id', {
    preHandler: [requirePermission('deals', 'update')],
    handler: controller.delete.bind(controller),
  })
}

/** GET /security/contractors/:id/availability — overlap query for assign dialog. */
export async function contractorAvailabilityRoutes(app: FastifyInstance) {
  const controller = buildController()

  app.get('/:id/availability', {
    preHandler: [requirePermission('contacts', 'read')],
    handler: controller.availability.bind(controller),
  })
}
