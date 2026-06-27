import type { FastifyInstance } from 'fastify'
import { VehicleService } from './vehicle.service.js'
import { VehicleController } from './vehicle.controller.js'
import vehicleMediaRoutes from '../vehicle-media/vehicle-media.routes.js'

export default async function vehicleRoutes(app: FastifyInstance) {
  const vehicleService = new VehicleService()
  const vehicleController = new VehicleController(vehicleService)

  // Register vehicle media routes (nested under /vehicles)
  await app.register(vehicleMediaRoutes, { prefix: '' })

  // List vehicles
  app.get('/', {
    handler: vehicleController.list.bind(vehicleController),
  })

  // Get distinct makes (for filters)
  app.get('/makes', {
    handler: vehicleController.getMakes.bind(vehicleController),
  })

  // Get models for a make (for filters)
  app.get('/makes/:make/models', {
    handler: vehicleController.getModels.bind(vehicleController),
  })

  // Get single vehicle
  app.get('/:id', {
    handler: vehicleController.getById.bind(vehicleController),
  })

  // Create vehicle
  app.post('/', {
    handler: vehicleController.create.bind(vehicleController),
  })

  // Update vehicle
  app.patch('/:id', {
    handler: vehicleController.update.bind(vehicleController),
  })

  // Update vehicle status
  app.patch('/:id/status', {
    handler: vehicleController.updateStatus.bind(vehicleController),
  })

  // Delete vehicle
  app.delete('/:id', {
    handler: vehicleController.delete.bind(vehicleController),
  })
}
