import type { FastifyInstance } from 'fastify'
import { FIReportingService } from './fi-reporting.service.js'
import { FIReportingController } from './fi-reporting.controller.js'

export default async function fiReportingRoutes(app: FastifyInstance) {
  const service = new FIReportingService()
  const controller = new FIReportingController(service)

  // Full dashboard with all metrics
  app.get('/dashboard', {
    handler: controller.getDashboard.bind(controller),
  })

  // Individual report endpoints
  app.get('/metrics', {
    handler: controller.getPerformanceMetrics.bind(controller),
  })

  app.get('/by-product-type', {
    handler: controller.getMetricsByProductType.bind(controller),
  })

  app.get('/user-performance', {
    handler: controller.getUserPerformance.bind(controller),
  })

  app.get('/branch-performance', {
    handler: controller.getBranchPerformance.bind(controller),
  })

  app.get('/status-breakdown', {
    handler: controller.getStatusBreakdown.bind(controller),
  })

  app.get('/commission-breakdown', {
    handler: controller.getCommissionBreakdown.bind(controller),
  })
}
