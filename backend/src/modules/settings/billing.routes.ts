import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import * as billingService from './billing.service.js'

export default async function billingRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/plans', async () => {
    const plans = await billingService.getPlans()
    return { success: true, data: plans }
  })

  app.get('/subscription', async (request) => {
    const subscription = await billingService.getSubscription(request.tenantId!)
    return { success: true, data: subscription }
  })

  app.get('/usage', async (request) => {
    const usage = await billingService.getUsage(request.tenantId!)
    return { success: true, data: usage }
  })

  app.get('/limits/:metric', async (request) => {
    const { metric } = request.params as { metric: string }
    const result = await billingService.checkLimit(request.tenantId!, metric as keyof billingService.UsageMetrics)
    return { success: true, data: result }
  })
}
