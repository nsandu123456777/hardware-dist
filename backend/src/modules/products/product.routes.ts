import type { FastifyInstance } from 'fastify'
import { ProductController } from './product.controller.js'
import { ProductService } from './product.service.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

const productService = new ProductService()
const productController = new ProductController(productService)

export async function productRoutes(app: FastifyInstance) {
  // ==========================================
  // Price Calculation Routes (before :id routes)
  // ==========================================

  // POST /products/calculate - Calculate price for a single product
  app.post('/calculate', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.calculatePrice.bind(productController),
  })

  // POST /products/calculate/bulk - Calculate prices for multiple products
  app.post('/calculate/bulk', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.bulkCalculatePrice.bind(productController),
  })

  // ==========================================
  // Product CRUD Routes
  // ==========================================

  // GET /products - List products (supports ?type=simple|dynamic|all)
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.listProducts.bind(productController),
  })

  // GET /products/:id - Get single product
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.getProduct.bind(productController),
  })

  // POST /products - Create product (simple or dynamic)
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'create')],
    handler: productController.createProduct.bind(productController),
  })

  // PATCH /products/:id - Update product
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.updateProduct.bind(productController),
  })

  // DELETE /products/:id - Delete product
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'delete')],
    handler: productController.deleteProduct.bind(productController),
  })

  // POST /products/:id/duplicate - Duplicate product with variables
  app.post('/:id/duplicate', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'create')],
    handler: productController.duplicateProduct.bind(productController),
  })

  // GET /products/:id/price-description - Get human-readable price description
  app.get('/:id/price-description', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.getPriceDescription.bind(productController),
  })

  // ==========================================
  // Stats, Deals, Activity Routes
  // ==========================================

  // GET /products/:id/stats - Get product statistics
  app.get('/:id/stats', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.getProductStats.bind(productController),
  })

  // GET /products/:id/deals - Get deals containing this product
  app.get('/:id/deals', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.getProductDeals.bind(productController),
  })

  // GET /products/:id/activity - Get recent activity for this product
  app.get('/:id/activity', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'read')],
    handler: productController.getProductActivity.bind(productController),
  })

  // ==========================================
  // Variable Routes
  // ==========================================

  // POST /products/:id/variables - Add variable
  app.post('/:id/variables', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.addVariable.bind(productController),
  })

  // PATCH /products/:id/variables/:variableId - Update variable
  app.patch('/:id/variables/:variableId', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.updateVariable.bind(productController),
  })

  // DELETE /products/:id/variables/:variableId - Delete variable
  app.delete('/:id/variables/:variableId', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.deleteVariable.bind(productController),
  })

  // PUT /products/:id/variables/reorder - Reorder variables
  app.put('/:id/variables/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.reorderVariables.bind(productController),
  })

  // ==========================================
  // Quantity Tier Routes
  // ==========================================

  // PUT /products/:id/quantity-tiers - Update quantity tiers
  app.put('/:id/quantity-tiers', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.updateQuantityTiers.bind(productController),
  })

  // DELETE /products/:id/quantity-tiers - Remove quantity tiers
  app.delete('/:id/quantity-tiers', {
    preHandler: [authenticate, requireTenant, requirePermission('products', 'update')],
    handler: productController.removeQuantityTiers.bind(productController),
  })
}

export default productRoutes
