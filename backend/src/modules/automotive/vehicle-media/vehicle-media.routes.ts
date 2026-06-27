import type { FastifyInstance } from 'fastify'
import { VehicleMediaService } from './vehicle-media.service.js'
import { VehicleMediaController } from './vehicle-media.controller.js'

export default async function vehicleMediaRoutes(app: FastifyInstance) {
  const mediaService = new VehicleMediaService()
  const mediaController = new VehicleMediaController(mediaService)

  // List media for vehicle
  app.get('/:vehicleId/media', {
    handler: mediaController.list.bind(mediaController),
  })

  // Get signed upload URL (step 1 of upload flow)
  app.post('/:vehicleId/media/upload-url', {
    handler: mediaController.getUploadUrl.bind(mediaController),
  })

  // Confirm upload after file uploaded to signed URL (step 3 of upload flow)
  app.post('/:vehicleId/media/confirm', {
    handler: mediaController.confirmUpload.bind(mediaController),
  })

  // Reorder media
  app.patch('/:vehicleId/media/reorder', {
    handler: mediaController.reorder.bind(mediaController),
  })

  // Set primary image
  app.patch('/:vehicleId/media/primary', {
    handler: mediaController.setPrimary.bind(mediaController),
  })

  // Update media item (caption, alt text)
  app.patch('/:vehicleId/media/:mediaId', {
    handler: mediaController.update.bind(mediaController),
  })

  // Delete media item
  app.delete('/:vehicleId/media/:mediaId', {
    handler: mediaController.delete.bind(mediaController),
  })
}
