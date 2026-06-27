import type { FastifyInstance } from 'fastify'
import { TestDriveService } from './test-drive.service.js'
import { TestDriveController } from './test-drive.controller.js'

export default async function testDriveRoutes(app: FastifyInstance) {
  const testDriveService = new TestDriveService()
  const testDriveController = new TestDriveController(testDriveService)

  // List test drives
  app.get('/', {
    handler: testDriveController.list.bind(testDriveController),
  })

  // Get today's test drives
  app.get('/today', {
    handler: testDriveController.getToday.bind(testDriveController),
  })

  // Get test drives for a specific vehicle
  app.get('/vehicle/:vehicleId', {
    handler: testDriveController.getByVehicle.bind(testDriveController),
  })

  // Get available slots for a vehicle (for booking UI)
  app.get('/vehicle/:vehicleId/slots', {
    handler: testDriveController.getAvailableSlots.bind(testDriveController),
  })

  // Get single test drive
  app.get('/:id', {
    handler: testDriveController.getById.bind(testDriveController),
  })

  // Create test drive
  app.post('/', {
    handler: testDriveController.create.bind(testDriveController),
  })

  // Update test drive
  app.patch('/:id', {
    handler: testDriveController.update.bind(testDriveController),
  })

  // Complete test drive
  app.post('/:id/complete', {
    handler: testDriveController.complete.bind(testDriveController),
  })

  // Mark as no-show
  app.post('/:id/no-show', {
    handler: testDriveController.markNoShow.bind(testDriveController),
  })

  // Cancel test drive
  app.post('/:id/cancel', {
    handler: testDriveController.cancel.bind(testDriveController),
  })

  // Delete test drive
  app.delete('/:id', {
    handler: testDriveController.delete.bind(testDriveController),
  })
}
