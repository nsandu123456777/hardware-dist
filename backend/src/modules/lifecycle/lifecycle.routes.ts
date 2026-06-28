import type { FastifyInstance, FastifyRequest } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { success } from '../../utils/response.js'
import * as svc from './lifecycle.service.js'

const read = [requirePermission('parts', 'read')]
const write = [requirePermission('parts', 'update')]

type IdParams = { Params: { id: string } }

export default async function lifecycleRoutes(app: FastifyInstance): Promise<void> {
  // Authenticate + resolve tenant user for every route in this module.
  app.addHook('preHandler', authenticate)
  app.addHook('preHandler', requireTenant)

  const tid = (r: FastifyRequest) => r.tenantId as string
  const uid = (r: FastifyRequest) => r.userId as string | undefined

  // ── Orders ──
  app.get('/orders', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.listOrders(tid(r), (r.query as { status?: string }).status))
  )
  app.get<IdParams>('/orders/:id', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.getOrder(tid(r), r.params.id))
  )
  app.get<IdParams>('/orders/:id/picking-list', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.pickingList(tid(r), r.params.id))
  )
  app.post('/orders/from-quote', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.createOrderFromQuote(tid(r), uid(r), (r.body as { quoteId: string }).quoteId), 201)
  )
  app.post<IdParams>('/orders/:id/allocate', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.allocateOrder(tid(r), uid(r), r.params.id))
  )
  app.post<IdParams>('/orders/:id/despatch', { preHandler: write }, async (r, reply) => {
    const b = r.body as { courierName?: string; waybillNumber?: string }
    return success(reply, await svc.despatchOrder(tid(r), uid(r), r.params.id, b.courierName ?? 'The Courier Guy', b.waybillNumber ?? `TCG${Date.now().toString().slice(-6)}ZA`))
  })
  app.post<IdParams>('/orders/:id/invoice', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.generateInvoiceFromOrder(tid(r), uid(r), r.params.id), 201)
  )

  // ── Invoices / AR ──
  app.get('/invoices', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.listInvoices(tid(r), (r.query as { status?: string }).status))
  )
  app.get('/invoices/aged-debtor', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.agedDebtor(tid(r)))
  )
  app.get<IdParams>('/invoices/:id', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.getInvoice(tid(r), r.params.id))
  )
  app.post<IdParams>('/invoices/:id/pay', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.recordInvoicePayment(tid(r), uid(r), r.params.id))
  )

  // ── Procurement ──
  app.get('/purchase-orders', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.listPurchaseOrders(tid(r), (r.query as { status?: string }).status))
  )
  app.get<IdParams>('/purchase-orders/:id', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.getPurchaseOrder(tid(r), r.params.id))
  )
  app.post<IdParams>('/purchase-orders/:id/send', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.sendPurchaseOrder(tid(r), uid(r), r.params.id))
  )
  app.post<IdParams>('/purchase-orders/:id/receive', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.receivePurchaseOrder(tid(r), uid(r), r.params.id))
  )
  app.get('/suppliers', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.listSuppliers(tid(r)))
  )
  app.get<IdParams>('/suppliers/:id', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.getSupplierDetail(tid(r), r.params.id))
  )

  // ── Accounts ──
  app.get('/accounts', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.listAccounts(tid(r)))
  )
  app.get<IdParams>('/accounts/:id/feed', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.accountFeed(tid(r), r.params.id))
  )
  app.post<IdParams>('/accounts/:id/state', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.setAccountState(tid(r), r.params.id, (r.body as { state: string }).state))
  )

  // ── Service (mocked surface) ──
  app.get('/service/overview', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.serviceOverview(tid(r)))
  )

  // ── Operational intelligence ──
  app.get('/insights', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.getInsights(tid(r)))
  )

  // ── Inventory ──
  app.get('/stock/movements', { preHandler: read }, async (r, reply) => {
    const q = r.query as { partId?: string; limit?: string }
    return success(reply, await svc.stockMovements(tid(r), q.partId, q.limit ? parseInt(q.limit, 10) : 100))
  })
  app.get('/stock/health', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.stockHealth(tid(r)))
  )
  app.post('/reorder/draft-pos', { preHandler: write }, async (r, reply) =>
    success(reply, await svc.draftPurchaseOrdersFromParts(tid(r), uid(r), (r.body as { partIds: string[] }).partIds ?? []))
  )
  app.get<IdParams>('/parts/:id/commitments', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.partCommitments(tid(r), r.params.id))
  )

  // ── Command Centre ──
  app.get('/command-centre/kpis', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.commandCentreKpis(tid(r)))
  )
  app.get('/today', { preHandler: read }, async (r, reply) =>
    success(reply, await svc.today(tid(r)))
  )
}
