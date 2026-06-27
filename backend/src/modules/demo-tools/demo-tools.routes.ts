import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { DemoToolsController } from './demo-tools.controller.js'
import { demoToolsService } from './demo-tools.service.js'

// Demo Tools — Phase R.10. NSA-tenant-only endpoints for mid-demo data
// injection. Mounted under /demo-tools (and /v1/demo-tools via versioned
// registration). Every route checks the tenant slug as a defence-in-depth
// guard so a misconfigured non-NSA tenant cannot reach the destructive
// endpoints even with a valid JWT.

const NSA_TENANT_SLUG = 'nsa-security'

async function requireNsaTenant(request: FastifyRequest, reply: FastifyReply) {
  if (request.tenant?.slug !== NSA_TENANT_SLUG) {
    reply.code(403).send({
      success: false,
      error: 'Forbidden',
      message: 'Demo Tools are only available on the NSA demo tenant.',
    })
  }
}

export default async function demoToolsRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)
  app.addHook('preHandler', requireTenant)
  app.addHook('preHandler', requireNsaTenant)

  const controller = new DemoToolsController(demoToolsService)

  // Health probe — useful for the frontend to detect that demo tools are
  // wired up on this tenant (Settings landing card hides the link if 404).
  app.get('/health', async () => ({ status: 'ok', tenant: NSA_TENANT_SLUG }))

  app.post('/recruitment/add-applications', controller.addApplications.bind(controller))
  // R.16: quoting equivalent — inject N fresh quote-request conversations.
  app.post('/quoting/add-quote-requests', controller.addQuoteRequests.bind(controller))
  // R.12: one-click commercial chain — Quote → Invoice → Paid → Job
  app.post('/quoting/run-commercial-chain', controller.runCommercialChain.bind(controller))
  app.post('/recruitment/add-passing-candidate', controller.addPassingCandidate.bind(controller))
  app.post('/recruitment/add-flagged', controller.addFlagged.bind(controller))
  app.post('/recruitment/add-failing-candidate', controller.addFailingCandidate.bind(controller))
  app.post('/recruitment/add-cleared', controller.addCleared.bind(controller))
  app.post('/recruitment/reset', controller.reset.bind(controller))
  app.post('/recruitment/restore', controller.restore.bind(controller))
}
