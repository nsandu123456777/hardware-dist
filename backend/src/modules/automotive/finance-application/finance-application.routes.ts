import type { FastifyInstance } from 'fastify'
import { FinanceApplicationService } from './finance-application.service.js'
import { FinanceApplicationController } from './finance-application.controller.js'

export default async function financeApplicationRoutes(app: FastifyInstance) {
  const financeApplicationService = new FinanceApplicationService()
  const financeApplicationController = new FinanceApplicationController(financeApplicationService)

  // List finance applications (with optional dealId filter)
  app.get('/', {
    handler: financeApplicationController.list.bind(financeApplicationController),
  })

  // Get finance providers list
  app.get('/providers', {
    handler: financeApplicationController.getProviders.bind(financeApplicationController),
  })

  // Get finance applications for a specific deal (used in deal sidebar)
  app.get('/deal/:dealId', {
    handler: financeApplicationController.getByDealId.bind(financeApplicationController),
  })

  // Get single finance application
  app.get('/:id', {
    handler: financeApplicationController.getById.bind(financeApplicationController),
  })

  // Create finance application
  app.post('/', {
    handler: financeApplicationController.create.bind(financeApplicationController),
  })

  // Update finance application
  app.patch('/:id', {
    handler: financeApplicationController.update.bind(financeApplicationController),
  })

  // Update finance application status
  app.patch('/:id/status', {
    handler: financeApplicationController.updateStatus.bind(financeApplicationController),
  })

  // Delete finance application
  app.delete('/:id', {
    handler: financeApplicationController.delete.bind(financeApplicationController),
  })
}
