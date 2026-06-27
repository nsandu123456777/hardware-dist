import type { FastifyInstance } from 'fastify'
import { TradeInMediaService } from './trade-in-media.service.js'
import { TradeInMediaController } from './trade-in-media.controller.js'

export default async function tradeInMediaRoutes(app: FastifyInstance) {
  const mediaService = new TradeInMediaService()
  const mediaController = new TradeInMediaController(mediaService)

  // Get signed upload URL (step 1 of upload flow)
  app.post('/:tradeInId/media/upload-url', {
    handler: mediaController.getUploadUrl.bind(mediaController),
  })

  // Confirm upload after file uploaded to signed URL (step 2 of upload flow)
  app.post('/:tradeInId/media/confirm', {
    handler: mediaController.confirmUpload.bind(mediaController),
  })

  // List media
  app.get('/:tradeInId/media', {
    handler: mediaController.list.bind(mediaController),
  })

  // Delete media
  app.delete('/:tradeInId/media/:mediaId', {
    handler: mediaController.delete.bind(mediaController),
  })

  // Reorder media
  app.patch('/:tradeInId/media/reorder', {
    handler: mediaController.reorder.bind(mediaController),
  })

  // Set primary
  app.patch('/:tradeInId/media/primary', {
    handler: mediaController.setPrimary.bind(mediaController),
  })

  // Update media metadata
  app.patch('/:tradeInId/media/:mediaId', {
    handler: mediaController.update.bind(mediaController),
  })
}
