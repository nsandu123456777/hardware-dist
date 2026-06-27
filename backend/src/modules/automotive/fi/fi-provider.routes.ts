import type { FastifyInstance } from 'fastify'
import { FIProviderService } from './fi-provider.service.js'
import { FIProviderController } from './fi-provider.controller.js'

export default async function fiProviderRoutes(app: FastifyInstance) {
  const service = new FIProviderService()
  const controller = new FIProviderController(service)

  // Get all active providers (for dropdowns)
  app.get('/all', {
    handler: controller.getAll.bind(controller),
  })

  // List providers with pagination
  app.get('/', {
    handler: controller.list.bind(controller),
  })

  // Get single provider
  app.get('/:id', {
    handler: controller.getById.bind(controller),
  })

  // Create provider
  app.post('/', {
    handler: controller.create.bind(controller),
  })

  // Update provider
  app.patch('/:id', {
    handler: controller.update.bind(controller),
  })

  // Delete provider
  app.delete('/:id', {
    handler: controller.delete.bind(controller),
  })
}
