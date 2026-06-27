import type { FastifyInstance } from 'fastify'
import fiProviderRoutes from './fi-provider.routes.js'
import fiProductCategoryRoutes from './fi-product-category.routes.js'
import fiProductRoutes from './fi-product.routes.js'
import dealFIProductRoutes, { dealNestedFIProductRoutes } from './deal-fi-product.routes.js'
import fiReportingRoutes from './fi-reporting.routes.js'
// Insurance Claims
import fiClaimV2Routes from './fi-claim-v2.routes.js'
import fiClaimDocumentRoutes from './fi-claim-document.routes.js'
export { registerPublicFIClaimRoutes } from './fi-claim-public.routes.js'

// Re-export types
export * from './fi-provider.types.js'
export * from './fi-product.types.js'
export * from './deal-fi-product.types.js'
export * from './fi-claim-v2.types.js'
export * from './fi-reporting.types.js'

// Re-export schemas
export * from './fi-provider.schema.js'
export * from './fi-product.schema.js'
export * from './deal-fi-product.schema.js'
export * from './fi-claim-v2.schema.js'
export * from './fi-claim-document.schema.js'

// Re-export services for use in other modules
export { FIProviderService } from './fi-provider.service.js'
export { FIProductCategoryService } from './fi-product-category.service.js'
export { FIProductService } from './fi-product.service.js'
export { DealFIProductService } from './deal-fi-product.service.js'
export { FIClaimV2Service } from './fi-claim-v2.service.js'
export { FIClaimDocumentService } from './fi-claim-document.service.js'
export { FIReportingService } from './fi-reporting.service.js'

/**
 * F&I Module Routes
 *
 * Mounts all F&I related routes under /fi prefix:
 * - /fi/providers - F&I Provider management
 * - /fi/categories - F&I Product Category management
 * - /fi/products - F&I Product catalog management
 * - /fi/deal-products - Deal F&I products (sales transactions)
 * - /fi/claims-v2 - Insurance claims management
 * - /fi/reports - Reporting and analytics
 */
export default async function fiRoutes(app: FastifyInstance) {
  // Provider management
  await app.register(fiProviderRoutes, { prefix: '/providers' })

  // Product category management
  await app.register(fiProductCategoryRoutes, { prefix: '/categories' })

  // Product catalog management
  await app.register(fiProductRoutes, { prefix: '/products' })

  // Deal F&I products (sales/transactions)
  await app.register(dealFIProductRoutes, { prefix: '/deal-products' })

  // Insurance Claims
  await app.register(fiClaimV2Routes, { prefix: '/claims-v2' })
  await app.register(fiClaimDocumentRoutes, { prefix: '/claims-v2' })

  // Reporting and analytics
  await app.register(fiReportingRoutes, { prefix: '/reports' })
}

/**
 * Deal-nested F&I routes for mounting under /deals/:dealId/fi-products
 * This provides a RESTful way to manage F&I products within a deal context
 */
export { dealNestedFIProductRoutes }
