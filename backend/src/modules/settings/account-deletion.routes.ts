import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import * as accountDeletionService from './account-deletion.service.js'

export default async function accountDeletionRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)
  // Initiate account deletion (30-day grace period)
  app.post('/', async (request) => {
    const body = request.body as {
      password: string
      confirmEmail: string
      twoFactorCode?: string
    }

    const result = await accountDeletionService.initiateAccountDeletion({
      userId: request.userId!,
      tenantId: request.tenantId!,
      password: body.password,
      confirmEmail: body.confirmEmail,
      twoFactorCode: body.twoFactorCode,
    })

    return { success: true, data: result }
  })

  // Cancel scheduled deletion
  app.post('/cancel', async (request) => {
    const body = request.body as { password: string }

    const result = await accountDeletionService.cancelAccountDeletion(request.userId!, body.password)

    return { success: true, data: result }
  })

  // Get deletion status
  app.get('/status', async (request) => {
    const status = await accountDeletionService.getDeletionStatus(request.userId!)
    return { success: true, data: status }
  })
}
