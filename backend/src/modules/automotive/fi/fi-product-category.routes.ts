import type { FastifyInstance } from 'fastify'
import { FIProductCategoryService } from './fi-product-category.service.js'
import { FIProductCategoryController } from './fi-product-category.controller.js'

export default async function fiProductCategoryRoutes(app: FastifyInstance) {
  const service = new FIProductCategoryService()
  const controller = new FIProductCategoryController(service)

  // Get all active categories (for dropdowns)
  app.get('/all', {
    handler: controller.getAll.bind(controller),
  })

  // List categories with pagination
  app.get('/', {
    handler: controller.list.bind(controller),
  })

  // Get single category
  app.get('/:id', {
    handler: controller.getById.bind(controller),
  })

  // Create category
  app.post('/', {
    handler: controller.create.bind(controller),
  })

  // Update category
  app.patch('/:id', {
    handler: controller.update.bind(controller),
  })

  // Delete category
  app.delete('/:id', {
    handler: controller.delete.bind(controller),
  })
}
