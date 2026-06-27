import type { FastifyInstance } from 'fastify'
import { PromotionController } from './promotion.controller.js'
import { PromotionService } from './promotion.service.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

const promotionService = new PromotionService()
const promotionController = new PromotionController(promotionService)

export async function promotionRoutes(app: FastifyInstance) {
  // ==========================================
  // Validation Routes (before :id routes)
  // ==========================================

  // POST /promotions/validate - Validate a promotion code
  app.post('/validate', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'read')],
    handler: promotionController.validateCode.bind(promotionController),
  })

  // POST /promotions/apply - Apply a promotion (record usage)
  app.post('/apply', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'update')],
    handler: promotionController.applyPromotion.bind(promotionController),
  })

  // ==========================================
  // Promotion CRUD Routes
  // ==========================================

  // GET /promotions - List promotions
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'read')],
    handler: promotionController.listPromotions.bind(promotionController),
  })

  // GET /promotions/:id - Get single promotion
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'read')],
    handler: promotionController.getPromotion.bind(promotionController),
  })

  // POST /promotions - Create promotion
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'create')],
    handler: promotionController.createPromotion.bind(promotionController),
  })

  // PATCH /promotions/:id - Update promotion
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'update')],
    handler: promotionController.updatePromotion.bind(promotionController),
  })

  // DELETE /promotions/:id - Delete promotion
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'delete')],
    handler: promotionController.deletePromotion.bind(promotionController),
  })

  // GET /promotions/:id/usage - Get promotion usage history
  app.get('/:id/usage', {
    preHandler: [authenticate, requireTenant, requirePermission('promotions', 'read')],
    handler: promotionController.getUsageHistory.bind(promotionController),
  })
}

export default promotionRoutes
