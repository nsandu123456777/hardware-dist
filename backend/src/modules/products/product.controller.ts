import type { FastifyRequest, FastifyReply } from 'fastify'
import type { ProductService } from './product.service.js'
import {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
  createProductVariableSchema,
  updateProductVariableSchema,
  calculatePriceSchema,
  bulkCalculatePriceSchema,
  updateQuantityTiersSchema,
  type CreateProductInput,
  type UpdateProductInput,
  type CreateProductVariableInput,
  type UpdateProductVariableInput,
  type CalculatePriceInput,
  type BulkCalculatePriceInput,
  type UpdateQuantityTiersInput,
} from './product.schema.js'
import { success, created, badRequest, paginated } from '../../utils/response.js'
import { z } from 'zod'

export class ProductController {
  constructor(private productService: ProductService) {}

  // ==========================================
  // Product CRUD Endpoints
  // ==========================================

  /**
   * GET /products
   * List products with pagination, filtering, and sorting
   * Supports ?type=simple|dynamic|all filter
   */
  async listProducts(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    const parseResult = listProductsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.productService.list(request, parseResult.data)
    return paginated(reply, result.products, result.pagination)
  }

  /**
   * GET /products/:id
   * Get a single product with variables
   */
  async getProduct(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const product = await this.productService.getById(request, request.params.id)
    return success(reply, { product })
  }

  /**
   * POST /products
   * Create a new product (simple or dynamic based on variables)
   */
  async createProduct(request: FastifyRequest<{ Body: CreateProductInput }>, reply: FastifyReply) {
    const parseResult = createProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const product = await this.productService.create(request, parseResult.data)
    return created(reply, { product })
  }

  /**
   * PATCH /products/:id
   * Update a product
   */
  async updateProduct(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateProductInput }>,
    reply: FastifyReply
  ) {
    const parseResult = updateProductSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const product = await this.productService.update(request, request.params.id, parseResult.data)
    return success(reply, { product })
  }

  /**
   * DELETE /products/:id
   * Soft delete a product
   */
  async deleteProduct(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.productService.delete(request, request.params.id)
    return success(reply, { message: 'Product deleted' })
  }

  /**
   * POST /products/:id/duplicate
   * Duplicate a product including all variables
   */
  async duplicateProduct(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const product = await this.productService.duplicate(request, request.params.id)
    return created(reply, { product })
  }

  // ==========================================
  // Variable Endpoints
  // ==========================================

  /**
   * POST /products/:id/variables
   * Add a variable to a product
   */
  async addVariable(
    request: FastifyRequest<{ Params: { id: string }; Body: CreateProductVariableInput }>,
    reply: FastifyReply
  ) {
    const parseResult = createProductVariableSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const variable = await this.productService.addVariable(request, request.params.id, parseResult.data)
    return created(reply, { variable })
  }

  /**
   * PATCH /products/:id/variables/:variableId
   * Update a variable
   */
  async updateVariable(
    request: FastifyRequest<{
      Params: { id: string; variableId: string }
      Body: UpdateProductVariableInput
    }>,
    reply: FastifyReply
  ) {
    const parseResult = updateProductVariableSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const variable = await this.productService.updateVariable(
      request,
      request.params.id,
      request.params.variableId,
      parseResult.data
    )
    return success(reply, { variable })
  }

  /**
   * DELETE /products/:id/variables/:variableId
   * Delete a variable
   */
  async deleteVariable(request: FastifyRequest<{ Params: { id: string; variableId: string } }>, reply: FastifyReply) {
    await this.productService.deleteVariable(request, request.params.id, request.params.variableId)
    return success(reply, { message: 'Variable deleted' })
  }

  /**
   * PUT /products/:id/variables/reorder
   * Reorder variables
   */
  async reorderVariables(
    request: FastifyRequest<{ Params: { id: string }; Body: { variableIds: string[] } }>,
    reply: FastifyReply
  ) {
    const schema = z.object({
      variableIds: z.array(z.string().uuid()).min(1),
    })

    const parseResult = schema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const variables = await this.productService.reorderVariables(
      request,
      request.params.id,
      parseResult.data.variableIds
    )
    return success(reply, { variables })
  }

  // ==========================================
  // Price Calculation Endpoints
  // ==========================================

  /**
   * POST /products/calculate
   * Calculate price for a product
   */
  async calculatePrice(request: FastifyRequest<{ Body: CalculatePriceInput }>, reply: FastifyReply) {
    const parseResult = calculatePriceSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.productService.calculatePrice(request, parseResult.data)
    return success(reply, { calculation: result })
  }

  /**
   * POST /products/calculate/bulk
   * Calculate prices for multiple products
   */
  async bulkCalculatePrice(request: FastifyRequest<{ Body: BulkCalculatePriceInput }>, reply: FastifyReply) {
    const parseResult = bulkCalculatePriceSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.productService.bulkCalculatePrice(request, parseResult.data)
    return success(reply, result)
  }

  /**
   * GET /products/:id/price-description
   * Get human-readable price description
   */
  async getPriceDescription(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const description = await this.productService.getPriceDescription(request, request.params.id)
    return success(reply, { description })
  }

  // ==========================================
  // Stats, Deals, Activity Endpoints
  // ==========================================

  /**
   * GET /products/:id/stats
   * Get product statistics (sales, revenue, margin, etc.)
   */
  async getProductStats(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const stats = await this.productService.getStats(request, request.params.id)
    return success(reply, { stats })
  }

  /**
   * GET /products/:id/deals
   * Get deals that include this product
   */
  async getProductDeals(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const deals = await this.productService.getDeals(request, request.params.id)
    return success(reply, { deals })
  }

  /**
   * GET /products/:id/activity
   * Get recent activity for this product
   */
  async getProductActivity(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const activity = await this.productService.getActivity(request, request.params.id)
    return success(reply, { activity })
  }

  // ==========================================
  // Quantity Tier Endpoints
  // ==========================================

  /**
   * PUT /products/:id/quantity-tiers
   * Update quantity tiers for a product
   */
  async updateQuantityTiers(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateQuantityTiersInput }>,
    reply: FastifyReply
  ) {
    const parseResult = updateQuantityTiersSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const product = await this.productService.updateQuantityTiers(request, request.params.id, parseResult.data)
    return success(reply, { product })
  }

  /**
   * DELETE /products/:id/quantity-tiers
   * Remove quantity tiers from a product
   */
  async removeQuantityTiers(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const product = await this.productService.removeQuantityTiers(request, request.params.id)
    return success(reply, { product })
  }
}
