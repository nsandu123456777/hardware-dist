import type { FastifyInstance } from 'fastify'
import { requirePermission } from '../../middleware/requirePermission.js'
import { AssessmentGroupsController } from './assessment-groups.controller.js'
import { assessmentGroupsService } from './assessment-groups.service.js'

export default async function assessmentGroupsRoutes(app: FastifyInstance) {
  const controller = new AssessmentGroupsController(assessmentGroupsService)

  app.get('/', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.list.bind(controller),
  })

  app.get('/auto-form-suggestion', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.getAutoFormSuggestion.bind(controller),
  })

  app.get('/:id', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.getById.bind(controller),
  })

  app.get('/:id/range-conversation', {
    preHandler: [requirePermission('recruitment', 'read')],
    handler: controller.getRangeConversation.bind(controller),
  })

  app.post('/', {
    preHandler: [requirePermission('recruitment', 'create')],
    handler: controller.formGroup.bind(controller),
  })

  app.post('/:id/record-range-response', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.recordRangeResponse.bind(controller),
  })

  app.post('/:id/send-to-range', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.sendToRange.bind(controller),
  })

  app.post('/:id/select-date', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.selectDate.bind(controller),
  })

  app.post('/:id/record-outcomes', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.recordOutcomes.bind(controller),
  })

  app.post('/:id/cancel', {
    preHandler: [requirePermission('recruitment', 'update')],
    handler: controller.cancel.bind(controller),
  })
}
