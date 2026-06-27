import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import * as securityService from './security.service.js'

const tokenSchema = z.object({
  token: z.string().min(6).max(8),
})

export default async function securityRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  // ============================================
  // TWO-FACTOR AUTHENTICATION
  // ============================================

  app.get('/2fa/status', async (request) => {
    const status = await securityService.getTwoFactorStatus(request.userId!)
    return { success: true, data: status }
  })

  app.post('/2fa/setup', async (request) => {
    const setup = await securityService.initiateTwoFactorSetup(request.userId!, request.tenantId!)
    return { success: true, data: setup }
  })

  app.post('/2fa/verify', async (request, reply) => {
    const { token } = tokenSchema.parse(request.body)
    try {
      const result = await securityService.verifyAndEnableTwoFactor(request.userId!, token)
      return { success: true, data: result }
    } catch (error) {
      return reply.status(400).send({
        success: false,
        error: error instanceof Error ? error.message : 'Verification failed',
      })
    }
  })

  app.post('/2fa/disable', async (request, reply) => {
    const { token } = tokenSchema.parse(request.body)
    try {
      const result = await securityService.disableTwoFactor(request.userId!, token)
      return { success: true, data: result }
    } catch (error) {
      return reply.status(400).send({
        success: false,
        error: error instanceof Error ? error.message : 'Disabling failed',
      })
    }
  })

  app.post('/2fa/backup-codes', async (request, reply) => {
    const { token } = tokenSchema.parse(request.body)
    try {
      const result = await securityService.regenerateBackupCodes(request.userId!, token)
      return { success: true, data: result }
    } catch (error) {
      return reply.status(400).send({
        success: false,
        error: error instanceof Error ? error.message : 'Regeneration failed',
      })
    }
  })

  // ============================================
  // SESSION MANAGEMENT
  // ============================================

  app.get('/sessions', async (request) => {
    const sessions = await securityService.listSessions(request.userId!)
    return { success: true, data: sessions }
  })

  app.delete('/sessions/:id', async (request) => {
    const { id } = request.params as { id: string }
    await securityService.revokeSession(request.userId!, id)
    return { success: true }
  })

  app.post('/sessions/revoke-all', async (request) => {
    // Get current session ID from request (would come from auth middleware)
    const currentSessionId = (request as { sessionId?: string }).sessionId || ''
    await securityService.revokeAllOtherSessions(request.userId!, currentSessionId)
    return { success: true }
  })

  // ============================================
  // LOGIN HISTORY
  // ============================================

  app.get('/login-history', async (request) => {
    const { limit } = (request.query as { limit?: string }) || {}
    const history = await securityService.getLoginHistory(request.userId!, limit ? parseInt(limit, 10) : 50)
    return { success: true, data: history }
  })
}
